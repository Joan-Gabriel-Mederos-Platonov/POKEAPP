# Poke KBT

La web privada de Pokémon del equipo KBT: Pokédex de la 1ª a la 9ª generación, tabla de tipos, perfiles de miembro y, en próximas fases, movimientos, objetos, regiones, combates con el motor de Showdown, salas de Nuzlocke, competitivo y hackroms.

Todo el código de la web está en la carpeta [`poke-app/`](poke-app). Hecha con **Next.js** (desplegada en **Vercel**) y **Supabase** (cuentas, perfiles y fotos).

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Entra en [supabase.com](https://supabase.com), crea una cuenta gratis y pulsa **New project** (región recomendada: *West EU*).
2. Cuando termine de crearse, ve a **SQL Editor → New query**, pega el contenido de [`poke-app/supabase/migrations/0001_base.sql`](poke-app/supabase/migrations/0001_base.sql) y pulsa **Run**. Si lo ejecutaste antes del 11/12/2026, ejecuta también [`poke-app/supabase/migrations/0002_permisos.sql`](poke-app/supabase/migrations/0002_permisos.sql).
3. Ve a **Authentication → Sign In / Providers** y **desactiva "Allow new users to sign up"**. Así nadie puede crearse una cuenta sin un código tuyo (la web crea las cuentas por su cuenta con la clave secreta).
4. En la misma página, dentro de **Email**, desactiva **"Confirm email"**.
5. Ve a **Project Settings → API** y copia: *Project URL*, la clave *anon / public* y la clave *service_role* (secreta).

### 2. Vercel
1. En [vercel.com](https://vercel.com) pulsa **Add New → Project** e importa este repositorio.
2. En **Root Directory** pulsa **Edit** y elige la carpeta **`poke-app`**. El *Framework Preset* debe quedar en **Next.js**.
3. Antes de desplegar, en **Environment Variables** añade:

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave *anon / public* |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave *service_role* (no la compartas nunca) |
| `ADMIN_SETUP_CODE` | Un código secreto que elijas tú para crear la cuenta de administrador |

4. Pulsa **Deploy**.

### 3. Primera cuenta de administrador
1. Abre la web, despliega **Acceso del administrador → Primera configuración**.
2. Escribe tu `ADMIN_SETUP_CODE`, tu usuario y tu contraseña. Esto solo funciona mientras no exista ningún administrador.
3. Desde **Admin → Códigos de alta** genera un código para cada miembro. Ellos entran en la web, pulsan **Tengo un código de alta** y se crean su cuenta.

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
