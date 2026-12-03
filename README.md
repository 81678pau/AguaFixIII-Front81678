# AguaFix front ciudadano

Angular. Registro, login con JWT, reportar fuga con foto y vista previa, lista de reportes con imágenes, búsqueda/severidad y lista de nombres de usuarios.

```powershell
npm ci
npm run build -- --base-href /app/
```

El front consume `/api` del mismo dominio donde se sirve. En producción será `http://pgrpetradarapi.ddns.net/app/`, y Nginx envía `/api/` a la API interna. No hay un endpoint localhost en el front. No requiere Mapbox ni servicios de mapas.

Docker publica `paugonzr/aguafix-iii-front:latest`. El workflow se ejecuta en cada push a main y despliega el front por SSH con `/opt/aguafix/deploy-front.sh`. Requiere Secrets `DOCKER_USER`, `DOCKER_PASSWORD`, `EC2_HOST`, `EC2_SSH_KEY`, `EC2_KNOWN_HOSTS`.

Las credenciales introducidas se mandan a la API; no se guardan las contraseñas. La sesión JWT se conserva en sessionStorage de la pestaña. Para uso público real agrega HTTPS antes de recibir contraseñas reales; HTTP se conserva porque la consigna lo permite.

El Nginx de este repo requiere un contenedor `api` en la misma red Docker; el Compose se crea desde el repo Terraform. Sirve el front bajo `/app/` y mantiene disponibles los endpoints originales de la API en la raíz.

## Publicación verificada

Front: http://pgrpetradarapi.ddns.net/app/
API: http://pgrpetradarapi.ddns.net/

La infraestructura se administra desde https://github.com/81678pau/AguaFixIII-Infra81678.
