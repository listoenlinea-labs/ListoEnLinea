# Portada inmersiva: medios opcionales

El sitio funciona sin archivos audiovisuales: el botón reproduce una presentación gráfica original de 24 segundos (no un MP4), y la guía elige una voz sintética en español, priorizando voces masculinas naturales disponibles en el dispositivo. No se descarga ningún medio antes de pulsar reproducción o activar voz. No se consulta a OpenAI desde el navegador.

## Video institucional

1. Añadir el MP4 propio (H.264/AAC, idealmente comprimido y con subtítulos incrustados) a `assets/media/listoenlinea-showcase.mp4`.
2. En `assets/media/studio-media.json`, cambiar `video` de null a `"assets/media/listoenlinea-showcase.mp4"`.
3. Comprobar reproducción, pausa, cierre y audio en móvil y escritorio. Si falta el archivo o falla la reproducción por error de formato, se conserva la presentación gráfica.

## Narración masculina de IA

La mejor calidad se obtiene generando los cuatro audios una sola vez, revisándolos y sirviéndolos como archivos estáticos. No hay coste de generación por visitante. El guion se mantiene en studio-experience.js.

El script opcional `scripts/generate-studio-guide.py` lee los cuatro guiones. Sin argumentos solo imprime texto; no llama a ninguna API. Para generar, instalar localmente `websocket-client` con pip, configurar OPENAI_API_KEY mediante el gestor de secretos o entorno local (no en el repositorio), y ejecutar:

```sh
python scripts/generate-studio-guide.py --generate
```

Usa gpt-realtime-2.1-mini y cedar; son cuatro solicitudes con coste, solo cuando se pasa --generate. No se ha ejecutado contra una cuenta real. Revisar los cuatro archivos WAV para confirmar texto, acento y calidad; opcionalmente comprimirlos a MP3 antes de publicar. Activar los archivos revisados en el manifiesto, por ejemplo:

```json
{
  "video": "assets/media/listoenlinea-showcase.mp4",
  "guide": ["assets/media/guide-1.wav", "assets/media/guide-2.wav", "assets/media/guide-3.wav", "assets/media/guide-4.wav"]
}
```

Si algún archivo no está listo, mantener null. La guía informa que la voz es sintética, solo habla con consentimiento y cancela audio al silenciar, cerrar o cambiar de pestaña. No guardar claves ni grabaciones de usuarios en estos archivos.

Referencias: https://developers.openai.com/api/docs/guides/realtime-conversations y https://developers.openai.com/api/docs/guides/text-to-speech (la antigua Speech API se retira en enero de 2027; por ello el generador usa Realtime).

## Opción recomendada: voz masculina con ElevenLabs (sin API en la web)

1. Entrar en https://elevenlabs.io/app/speech-synthesis/text-to-speech y seleccionar una voz masculina nativa de español de México o latinoamericano neutro con derechos comerciales. Comparar muestras de dos o tres voces.
2. Usar Eleven Multilingual v2 para consistencia o Eleven v4 para mayor expresividad, según disponibilidad del plan. Como punto de partida en Multilingual v2: estabilidad 0.45, similitud 0.75, estilo 0.10, velocidad 0.96. Ajustar a oído; no es una garantía de naturalidad.
3. Ejecutar `python scripts/generate-studio-guide.py` sin argumentos para imprimir los cuatro textos actuales de la guía (sin llamadas a API). Generar cada texto por separado, escuchar y descargar los MP3 como `guide-1.mp3` a `guide-4.mp3`.
4. Subir los MP3 a `assets/media/` y cambiar únicamente el array `guide` en `studio-media.json` a:
   `["assets/media/guide-1.mp3","assets/media/guide-2.mp3","assets/media/guide-3.mp3","assets/media/guide-4.mp3"]`
   No cambiar el valor de video si ya se configuró.
5. Probar activación de voz, siguiente/anterior, silenciar, cerrar y salir de la pestaña. Los audios se reproducen solo a petición y no requieren una suscripción por visitante ni una clave en GoDaddy/Hostinger. Usar un plan/licencia que permita uso comercial: https://elevenlabs.io/docs/overview/capabilities/text-to-speech.

No se generaron audios en este PR ni se contrataron servicios. El navegador sigue siendo la alternativa si falta un audio o falla la reproducción.
