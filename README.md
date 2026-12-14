# Poke KBT

La web privada de Pokémon del equipo KBT: Pokédex de la 1ª a la 9ª generación, tabla de tipos, perfiles de miembro y, en próximas fases, movimientos, objetos, regiones, combates con el motor de Showdown, salas de Nuzlocke, competitivo y hackroms.

Todo el código de la web está en la carpeta [`poke-app/`](poke-app). Hecha con **Next.js** (desplegada en **Vercel**) y **Supabase** (cuentas, perfiles y fotos).

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New query**, pega el contenido de [`poke-app/supabase/migrations/0003_miembros.sql`](poke-app/supabase/migrations/0003_miembros.sql) y pulsa **Run**. Se puede ejecutar varias veces.
3. En **Project Settings → API** copia la *Project URL* y la clave secreta (*service_role* o `sb_secret_…`).

La web no usa Supabase Auth ni la clave pública: solo el servidor habla con la base de datos.

### 2. Vercel
1. Importa el repositorio y en **Root Directory** elige **`poke-app`**.
2. En **Settings → Environment Variables** crea:

| Variable | Valor |
| --- | --- |
| `SUPABASE_URL` | Project URL de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta de Supabase |
| `ADMIN_PASSWORD` | Tu contraseña de administrador |
| `MEMBER_SECRET` | Un texto aleatorio de 40 caracteres (genéralo en [1password.com/password-generator](https://1password.com/password-generator)) |
| `DISCORD_WEBHOOK_URL` | Opcional: canal de Discord para los avisos |
| `APP_TZ` | Opcional: zona horaria de los avisos (por defecto `Europe/Madrid`) |
| `CRON_SECRET` | Otro texto aleatorio de 40 caracteres, distinto, para las copias automáticas |

3. Despliega.

### 3. Dar de alta a los miembros
1. Entra en `/admin` (o en la pantalla de acceso, **Acceso del administrador**) con tu `ADMIN_PASSWORD`.
2. En **Miembros**, escribe el usuario y pulsa **Crear y generar código**. El código (tipo `ABCD-EF23`) vale 7 días y un solo uso.
3. La persona entra en la web, pulsa **Tengo un código**, escribe su usuario, el código y su contraseña.
4. Si alguien olvida su contraseña, genérale un código nuevo desde el panel.

## Desarrollo en local

```bash
cd poke-app
npm install
cp .env.example .env.local   # y rellena las variables
npm run dev
```

## Datos

Los datos de Pokémon (nombres en español, tipos, estadísticas, habilidades, evoluciones y formas) salen de los CSV públicos de [PokeAPI](https://github.com/PokeAPI/pokeapi) y se guardan en `poke-app/src/data/`. Para regenerarlos:

```bash
cd poke-app
git clone --depth 1 https://github.com/PokeAPI/pokeapi /tmp/pokeapi
npm run data -- /tmp/pokeapi/data/v2/csv
```

Las imágenes se cargan desde el repositorio público [PokeAPI/sprites](https://github.com/PokeAPI/sprites).

Pokémon y sus nombres son marcas de Nintendo, Game Freak y The Pokémon Company. Este es un proyecto de fans sin ánimo de lucro.

## Copias de seguridad

- Panel `/admin` → pestaña **Copias**: hacer copia ahora, descargar, restaurar.
- Copia automática semanal con [cron-job.org](https://cron-job.org) (gratis): un job a `https://TU-WEB.vercel.app/api/cron/copia` con la cabecera `Authorization: Bearer <CRON_SECRET>`, los lunes a las 04:00.
- Se guardan en el cajón privado `copias` de Supabase Storage. Se quedan las 4 últimas.

## Salud y avisos

- SQL: `poke-app/supabase/migrations/0005_salud.sql` (funciones `pk_db_size()` y `pk_storage_size()`).
- Panel `/admin` → pestaña **Salud**: último error, filas, tamaño de la base y de Storage, copias y variables.
- Avisos a Discord: job en cron-job.org cada 30 minutos a `https://TU-WEB.vercel.app/api/cron/avisos` con la cabecera `Authorization: Bearer <CRON_SECRET>`.

## Tareas automáticas (cron-job.org)

| Job | URL | Cuándo |
|---|---|---|
| Copia de seguridad | `https://TU-WEB.vercel.app/api/cron/copia` | Lunes 04:00 |
| Revisión y avisos | `https://TU-WEB.vercel.app/api/cron/avisos` | Cada 30 minutos |

Las dos con la cabecera `Authorization: Bearer <CRON_SECRET>`. Tienen candado (no se ejecutan dos veces a la vez), un tope de unos 22 s y responden siempre 200 con la clave correcta. La última ejecución de cada una se ve en `/admin` → **Salud**.

## App instalable (PWA)

- En el móvil: abre la web → menú del navegador → **Añadir a pantalla de inicio**. En el ordenador (Chrome/Edge): Más → **Instalar app**, o el icono de instalar en la barra de direcciones.
- El service worker (`poke-app/public/sw.js`) nunca guarda `/api/`, `/admin` ni `/acceso`, ni las páginas (tienen datos de miembros). Guarda los archivos de la web y hasta 600 sprites. Sin conexión muestra `offline.html`.
- Si cambias `sw.js`, sube `VERSION` para que los navegadores borren lo guardado antes.

<!-- Redespliegue de producción: 14-dic-2026 -->
