"""
Criterium — Backend FastAPI
Evaluaciones criteriales con Claude como motor de razonamiento.
"""

import hashlib
import logging
import random
import secrets
import string
import sys
from pathlib import Path
from uuid import UUID

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).parent))

from src.claude_client import generar_criterios, generar_diagnostico_plan, generar_instrumento
from src.config import ALLOWED_ORIGINS
from src.database import Base, engine, get_db
from src.models import Proyecto, Respuesta

logging.basicConfig(
    level=logging.WARNING,
    format="%(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("criterium")

Base.metadata.create_all(bind=engine)

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="Criterium API", version="1.0.0", docs_url=None, redoc_url=None)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type", "X-Admin-Token"],
    allow_credentials=False,
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


# ── Helpers de seguridad ─────────────────────────────────────────────────────

def _generar_codigo() -> str:
    chars = string.ascii_lowercase + string.digits
    return "".join(random.choices(chars, k=8))


def _generar_admin_token() -> str:
    return secrets.token_urlsafe(32)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _verificar_token(token: str, stored_hash: str) -> bool:
    return secrets.compare_digest(_hash_token(token), stored_hash)


def _get_proyecto_by_token(token: str, db: Session) -> Proyecto:
    """Busca un proyecto por admin_token. Lanza 401 si no existe o el token es inválido."""
    token_hash = _hash_token(token)
    proyecto = db.query(Proyecto).filter(Proyecto.admin_token_hash == token_hash).first()
    if proyecto is None:
        logger.warning("Intento de acceso con admin_token inválido")
        raise HTTPException(status_code=401, detail="Token de administración inválido")
    return proyecto


def _require_mutable(proyecto: Proyecto) -> None:
    if proyecto.activo:
        raise HTTPException(status_code=403, detail="El proyecto está activo y no puede modificarse")


# ── Modelos de request/response ──────────────────────────────────────────────

class CrearProyectoRequest(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=255)
    marco: str = Field(..., min_length=10, max_length=15000)

    @field_validator("nombre")
    @classmethod
    def nombre_strip(cls, v: str) -> str:
        return v.strip()

    @field_validator("marco")
    @classmethod
    def marco_strip(cls, v: str) -> str:
        return v.strip()


class AprobacionesRequest(BaseModel):
    aprobaciones: list[dict]  # [{id: str, aprobado: bool}]


class RespuestaParticipanteRequest(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=100)
    respuestas: dict  # {criterio_id: nivel (1-4)}

    @field_validator("nombre")
    @classmethod
    def nombre_strip(cls, v: str) -> str:
        return v.strip()


# ── Endpoints públicos ───────────────────────────────────────────────────────

@app.post("/api/proyectos")
async def crear_proyecto(body: CrearProyectoRequest, db: Session = Depends(get_db)):
    """Crea un nuevo proyecto. Devuelve codigo y admin_token (solo en este momento)."""
    admin_token = _generar_admin_token()

    # Garantiza unicidad del codigo
    for _ in range(10):
        codigo = _generar_codigo()
        if not db.query(Proyecto).filter(Proyecto.codigo == codigo).first():
            break
    else:
        raise HTTPException(500, "No se pudo generar un código único. Intenta de nuevo.")

    proyecto = Proyecto(
        codigo=codigo,
        admin_token_hash=_hash_token(admin_token),
        nombre=body.nombre,
        marco=body.marco,
    )
    db.add(proyecto)
    db.commit()

    return {"codigo": codigo, "admin_token": admin_token}


@app.get("/api/p/{codigo}")
async def get_proyecto_publico(codigo: str, db: Session = Depends(get_db)):
    """Info pública del proyecto para el participante (solo si está activo)."""
    proyecto = db.query(Proyecto).filter(Proyecto.codigo == codigo).first()
    if proyecto is None:
        raise HTTPException(404, "Proyecto no encontrado")
    if not proyecto.activo:
        raise HTTPException(403, "Este proyecto no está disponible todavía")
    return {
        "nombre": proyecto.nombre,
        "instrumento": proyecto.instrumento,
        "criterios": proyecto.criterios,
    }


@app.post("/api/p/{codigo}/respuestas")
async def crear_respuesta(
    codigo: str,
    body: RespuestaParticipanteRequest,
    db: Session = Depends(get_db),
):
    """Guarda las respuestas del participante. Devuelve el id para el paso siguiente."""
    proyecto = db.query(Proyecto).filter(Proyecto.codigo == codigo).first()
    if proyecto is None:
        raise HTTPException(404, "Proyecto no encontrado")
    if not proyecto.activo:
        raise HTTPException(403, "Este proyecto no está disponible")

    # Valida que todas las respuestas correspondan a criterios del proyecto
    criterios_ids = {c["id"] for c in (proyecto.criterios or []) if c.get("aprobado")}
    for cid, nivel in body.respuestas.items():
        if cid not in criterios_ids:
            raise HTTPException(422, f"Criterio desconocido: {cid}")
        if nivel not in (1, 2, 3, 4):
            raise HTTPException(422, f"Nivel inválido para criterio {cid}: debe ser 1-4")

    respuesta = Respuesta(
        proyecto_id=proyecto.id,
        nombre=body.nombre,
        respuestas=body.respuestas,
    )
    db.add(respuesta)
    db.commit()
    db.refresh(respuesta)

    return {"id": str(respuesta.id)}


@app.post("/api/p/{codigo}/respuestas/{respuesta_id}/evaluar")
async def evaluar_respuesta(
    codigo: str,
    respuesta_id: UUID,
    db: Session = Depends(get_db),
):
    """Genera diagnóstico y plan de mejora para una respuesta de participante."""
    proyecto = db.query(Proyecto).filter(Proyecto.codigo == codigo).first()
    if proyecto is None:
        raise HTTPException(404, "Proyecto no encontrado")

    respuesta = db.query(Respuesta).filter(
        Respuesta.id == respuesta_id,
        Respuesta.proyecto_id == proyecto.id,
    ).first()
    if respuesta is None:
        raise HTTPException(404, "Respuesta no encontrada")

    if respuesta.diagnostico is not None:
        # Ya fue evaluada; devuelve el resultado cacheado
        return {"diagnostico": respuesta.diagnostico, "plan": respuesta.plan}

    resultado = await generar_diagnostico_plan(
        marco=proyecto.marco,
        instrumento=proyecto.instrumento or [],
        nombre_participante=respuesta.nombre,
        respuestas=respuesta.respuestas,
    )

    respuesta.diagnostico = resultado["diagnostico"]
    respuesta.plan = resultado["plan"]
    db.commit()

    return resultado


@app.get("/api/p/{codigo}/respuestas/{respuesta_id}")
async def get_respuesta_participante(
    codigo: str,
    respuesta_id: UUID,
    db: Session = Depends(get_db),
):
    """Devuelve el resultado de un participante."""
    proyecto = db.query(Proyecto).filter(Proyecto.codigo == codigo).first()
    if proyecto is None:
        raise HTTPException(404, "Proyecto no encontrado")

    respuesta = db.query(Respuesta).filter(
        Respuesta.id == respuesta_id,
        Respuesta.proyecto_id == proyecto.id,
    ).first()
    if respuesta is None:
        raise HTTPException(404, "Respuesta no encontrada")

    return {
        "nombre": respuesta.nombre,
        "respuestas": respuesta.respuestas,
        "diagnostico": respuesta.diagnostico,
        "plan": respuesta.plan,
        "enviado_en": respuesta.enviado_en,
    }


# ── Endpoints de administración (requieren X-Admin-Token) ────────────────────

@app.get("/api/admin/proyecto")
@limiter.limit("20/minute")
async def get_proyecto_admin(
    request: Request,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    return {
        "nombre": proyecto.nombre,
        "codigo": proyecto.codigo,
        "activo": proyecto.activo,
        "criterios": proyecto.criterios,
        "instrumento": proyecto.instrumento,
        "creado_en": proyecto.creado_en,
    }


@app.post("/api/admin/criterios")
@limiter.limit("20/minute")
async def generar_criterios_endpoint(
    request: Request,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    _require_mutable(proyecto)

    resultado = await generar_criterios(proyecto.marco)

    # Inicializa aprobado=True para todos (el diseñador puede rechazar individualmente)
    criterios = resultado["criterios"]
    for c in criterios:
        c.setdefault("aprobado", True)

    proyecto.criterios = criterios
    db.commit()

    return {
        "criterios": criterios,
        "advertencia": resultado.get("advertencia"),
    }


@app.patch("/api/admin/criterios")
@limiter.limit("20/minute")
async def guardar_aprobaciones(
    request: Request,
    body: AprobacionesRequest,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    _require_mutable(proyecto)

    if not proyecto.criterios:
        raise HTTPException(400, "El proyecto no tiene criterios generados todavía")

    aprobaciones_map = {a["id"]: a["aprobado"] for a in body.aprobaciones}
    criterios_actualizados = []
    for c in proyecto.criterios:
        copia = dict(c)
        if copia["id"] in aprobaciones_map:
            copia["aprobado"] = aprobaciones_map[copia["id"]]
        criterios_actualizados.append(copia)

    proyecto.criterios = criterios_actualizados
    db.commit()

    return {"criterios": criterios_actualizados}


@app.post("/api/admin/instrumento")
@limiter.limit("20/minute")
async def generar_instrumento_endpoint(
    request: Request,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    _require_mutable(proyecto)

    if not proyecto.criterios:
        raise HTTPException(400, "El proyecto no tiene criterios generados")

    aprobados = [c for c in proyecto.criterios if c.get("aprobado")]
    if not aprobados:
        raise HTTPException(400, "Debes aprobar al menos un criterio antes de generar el instrumento")

    instrumento = await generar_instrumento(proyecto.marco, aprobados)
    proyecto.instrumento = instrumento
    db.commit()

    return {"instrumento": instrumento}


@app.post("/api/admin/activar")
@limiter.limit("20/minute")
async def activar_proyecto(
    request: Request,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    _require_mutable(proyecto)

    if not proyecto.instrumento:
        raise HTTPException(400, "El proyecto no tiene instrumento generado")

    proyecto.activo = True
    db.commit()

    return {"activo": True, "codigo": proyecto.codigo}


@app.get("/api/admin/respuestas")
@limiter.limit("20/minute")
async def listar_respuestas(
    request: Request,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    respuestas = (
        db.query(Respuesta)
        .filter(Respuesta.proyecto_id == proyecto.id)
        .order_by(Respuesta.enviado_en.desc())
        .all()
    )
    return [
        {
            "id": str(r.id),
            "nombre": r.nombre,
            "enviado_en": r.enviado_en,
            "tiene_diagnostico": r.diagnostico is not None,
        }
        for r in respuestas
    ]


@app.get("/api/admin/respuestas/{respuesta_id}")
@limiter.limit("20/minute")
async def get_respuesta_admin(
    request: Request,
    respuesta_id: UUID,
    x_admin_token: str = Header(..., alias="X-Admin-Token"),
    db: Session = Depends(get_db),
):
    proyecto = _get_proyecto_by_token(x_admin_token, db)
    respuesta = db.query(Respuesta).filter(
        Respuesta.id == respuesta_id,
        Respuesta.proyecto_id == proyecto.id,
    ).first()
    if respuesta is None:
        raise HTTPException(404, "Respuesta no encontrada")

    return {
        "nombre": respuesta.nombre,
        "respuestas": respuesta.respuestas,
        "diagnostico": respuesta.diagnostico,
        "plan": respuesta.plan,
        "enviado_en": respuesta.enviado_en,
    }


@app.get("/api/health")
async def health():
    return {"status": "ok"}


# ── Servir frontend en producción ────────────────────────────────────────────

FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="static-assets")


@app.get("/")
async def serve_root():
    if FRONTEND_DIST.exists():
        return FileResponse(str(FRONTEND_DIST / "index.html"))
    return JSONResponse({"service": "Criterium API", "health": "/api/health"})


@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    if not FRONTEND_DIST.exists():
        raise HTTPException(404, "Frontend no compilado. Ejecuta: cd frontend && npm run build")
    static_file = FRONTEND_DIST / full_path
    if static_file.is_file():
        return FileResponse(str(static_file))
    return FileResponse(str(FRONTEND_DIST / "index.html"))
