from uuid import uuid4
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.sql import func

from src.database import Base


class Proyecto(Base):
    __tablename__ = "proyectos"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    codigo           = Column(String(8), unique=True, nullable=False, index=True)
    admin_token_hash = Column(String(64), nullable=False)  # SHA-256 hex, 64 chars
    nombre           = Column(String(255), nullable=False)
    marco            = Column(Text, nullable=False)
    criterios        = Column(JSONB, nullable=True)   # [{id, texto, definicion, cita_textual, aprobado}]
    instrumento      = Column(JSONB, nullable=True)   # [{criterio_id, descriptores:[{nivel,texto}]}]
    activo           = Column(Boolean, default=False, nullable=False)
    creado_en        = Column(DateTime(timezone=True), server_default=func.now())


class Respuesta(Base):
    __tablename__ = "respuestas"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    proyecto_id = Column(UUID(as_uuid=True), ForeignKey("proyectos.id"), nullable=False, index=True)
    nombre      = Column(String(255), nullable=False)
    respuestas  = Column(JSONB, nullable=False)   # {criterio_id: nivel_elegido (1-4)}
    diagnostico = Column(Text, nullable=True)
    plan        = Column(JSONB, nullable=True)    # [{criterio_id, criterio_nombre, nivel_actual, acciones:[str]}]
    enviado_en  = Column(DateTime(timezone=True), server_default=func.now())
