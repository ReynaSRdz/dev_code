# DevCore

Demo frontend para gestionar proyectos de desarrollo, APIs, documentación técnica, diagramas de arquitectura, notas y tareas.

No requiere cuenta ni backend. Los cambios se guardan en `localStorage` del navegador donde se ejecuta la demo. No introduzcas credenciales reales: los valores de la bóveda no están cifrados. El chat de IA es solo demostrativo; el explorador de APIs realiza peticiones desde el navegador y algunos servidores pueden bloquearlas por CORS.

## Capturas

### Inicio

![Pantalla de bienvenida de DevCore](./docs/screenshots/landing.png)

### Resumen del proyecto

![Panel de resumen del proyecto](./docs/screenshots/workspace.png)

### Explorador de APIs

![Explorador de APIs con endpoints de ejemplo](./docs/screenshots/api-explorer.png)

## Ejecutar localmente

**Requisitos:** Node.js

1. Instala las dependencias:
   `npm ci`
2. Inicia la aplicación:
   `npm run dev`

## Publicar en GitHub Pages

El workflow de GitHub Actions de `.github/workflows/pages.yml` compila y publica la versión estática al hacer push a `main`. En GitHub, habilita Pages con **GitHub Actions** como fuente de despliegue. Los datos de demo se guardan localmente en cada navegador y no se comparten entre visitantes.
