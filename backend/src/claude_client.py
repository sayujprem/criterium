"""
Llamadas a Claude: sin streaming, sin tool-use. Devuelve JSON validado.
Reintenta una vez si el primer intento no produce JSON parseable.
"""

import asyncio
import json
import re

import anthropic
from fastapi import HTTPException

from src.config import ANTHROPIC_API_KEY, MODEL, MAX_TOKENS

_client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)

_SYSTEM_CRITERIOS = """Eres un experto en evaluación criterial. Tu única función es derivar criterios observables y medibles a partir de un marco referencial proporcionado por el usuario.

Reglas absolutas:
- Solo derivas criterios que estén explícitamente respaldados por el marco. No inventes ni extrapoles.
- Si el marco es ambiguo o insuficiente para derivar criterios confiables, lo indicas en el campo "advertencia".
- Devuelves ÚNICAMENTE JSON válido, sin texto previo ni posterior, sin bloques de código markdown.

Formato de respuesta:
{
  "criterios": [
    {
      "id": "c1",
      "texto": "Nombre corto del criterio (máx 60 caracteres)",
      "definicion": "Definición precisa y observable del criterio (2-3 oraciones)",
      "cita_textual": "Fragmento literal del marco que respalda este criterio"
    }
  ],
  "advertencia": "Solo si el marco tiene problemas; omite el campo si no hay advertencia"
}

Deriva entre 4 y 6 criterios. Si el marco no alcanza para 4 criterios sólidos, deriva los que puedas y explica en "advertencia"."""

_SYSTEM_INSTRUMENTO = """Eres un experto en construcción de rúbricas criteriales. Tu función es construir un instrumento de evaluación con cuatro niveles de desempeño para cada criterio aprobado.

Reglas absolutas:
- Los descriptores de cada nivel deben ser observables, concretos y distinguibles entre sí.
- Los descriptores deben estar anclados al marco referencial proporcionado.
- Nivel 1 = desempeño inicial/básico. Nivel 4 = desempeño experto/avanzado.
- Devuelves ÚNICAMENTE JSON válido, sin texto previo ni posterior, sin bloques de código markdown.

Formato de respuesta (array en la raíz):
[
  {
    "criterio_id": "c1",
    "descriptores": [
      {"nivel": 1, "texto": "Descriptor observable del nivel 1"},
      {"nivel": 2, "texto": "Descriptor observable del nivel 2"},
      {"nivel": 3, "texto": "Descriptor observable del nivel 3"},
      {"nivel": 4, "texto": "Descriptor observable del nivel 4"}
    ]
  }
]"""

_SYSTEM_DIAGNOSTICO = """Eres un experto en diagnóstico de competencias por autoevaluación. Tu función es generar un diagnóstico personalizado y un plan de mejora a partir de los resultados de autoevaluación de un participante.

Reglas absolutas:
- El diagnóstico DEBE incluir de forma visible que refleja la autopercepción del participante, no una medición objetiva.
- El plan de mejora SOLO incluye criterios donde el participante se valoró en nivel 1 o 2.
- Si todos los niveles son 3 o 4, el plan es un array vacío y el diagnóstico lo menciona positivamente.
- Las acciones deben ser concretas, accionables y ancladas al marco referencial.
- Devuelves ÚNICAMENTE JSON válido, sin texto previo ni posterior, sin bloques de código markdown.

Formato de respuesta:
{
  "diagnostico": "Texto de 2-3 párrafos. El primer párrafo menciona explícitamente que este diagnóstico se basa en la autopercepción del participante.",
  "plan": [
    {
      "criterio_id": "c1",
      "criterio_nombre": "Nombre del criterio",
      "nivel_actual": 2,
      "acciones": ["Acción concreta 1", "Acción concreta 2", "Acción concreta 3"]
    }
  ]
}"""


async def _llamar_claude(system: str, messages: list[dict]) -> dict | list:
    loop = asyncio.get_event_loop()
    msgs = list(messages)

    for intento in range(2):
        response = await loop.run_in_executor(
            None,
            lambda m=msgs: _client.messages.create(
                model=MODEL,
                max_tokens=MAX_TOKENS,
                system=system,
                messages=m,
            ),
        )
        text = response.content[0].text

        # Extrae JSON de bloques ```json ... ``` si Claude los añade
        match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
        json_text = match.group(1) if match else text.strip()

        try:
            return json.loads(json_text)
        except json.JSONDecodeError:
            if intento == 0:
                msgs = msgs + [
                    {"role": "assistant", "content": text},
                    {
                        "role": "user",
                        "content": "Tu respuesta anterior no era JSON válido. Devuelve SOLO el JSON, sin texto adicional ni bloques de código.",
                    },
                ]
            else:
                raise HTTPException(
                    status_code=502,
                    detail="Claude no devolvió JSON válido tras dos intentos. Intenta de nuevo.",
                )


async def generar_criterios(marco: str) -> dict:
    messages = [{"role": "user", "content": f"Marco referencial:\n\n{marco}"}]
    result = await _llamar_claude(_SYSTEM_CRITERIOS, messages)
    if not isinstance(result, dict) or "criterios" not in result:
        raise HTTPException(502, "Respuesta de Claude con formato inesperado en criterios")
    return result


async def generar_instrumento(marco: str, criterios_aprobados: list[dict]) -> list:
    criterios_json = json.dumps(criterios_aprobados, ensure_ascii=False)
    messages = [
        {
            "role": "user",
            "content": f"Marco referencial:\n\n{marco}\n\nCriterios aprobados:\n\n{criterios_json}",
        }
    ]
    result = await _llamar_claude(_SYSTEM_INSTRUMENTO, messages)
    if not isinstance(result, list):
        raise HTTPException(502, "Respuesta de Claude con formato inesperado en instrumento")
    return result


async def generar_diagnostico_plan(
    marco: str,
    instrumento: list[dict],
    nombre_participante: str,
    respuestas: dict,
) -> dict:
    instrumento_json = json.dumps(instrumento, ensure_ascii=False)
    respuestas_json = json.dumps(respuestas, ensure_ascii=False)
    messages = [
        {
            "role": "user",
            "content": (
                f"Marco referencial:\n\n{marco}\n\n"
                f"Instrumento:\n\n{instrumento_json}\n\n"
                f"Nombre del participante: {nombre_participante}\n\n"
                f"Respuestas (criterio_id → nivel elegido 1-4):\n\n{respuestas_json}"
            ),
        }
    ]
    result = await _llamar_claude(_SYSTEM_DIAGNOSTICO, messages)
    if not isinstance(result, dict) or "diagnostico" not in result or "plan" not in result:
        raise HTTPException(502, "Respuesta de Claude con formato inesperado en diagnóstico")
    return result
