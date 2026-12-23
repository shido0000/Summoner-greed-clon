import { UnityPhase } from './types';

export const PHASE_6: UnityPhase = {
  id: 6,
  name: 'Fase 6: Montaje, APK Android y Assets',
  summary:
    'Guía paso a paso para importar el proyecto en Unity 2022 LTS (URP 2D), crear assets placeholder, configurar Android API 24+, compilar el APK y sustituir gráficos finales.',
  notes: [
    'Verificación de alcance: el código base evita dependencias externas de pago y solo requiere TextMeshPro, Input System y URP 2D (oficiales de Unity).',
    'Para evitar errores de sincronización con reloj local del dispositivo, en producción puedes validar timestamps contra un servidor NTP ligero.',
  ],
  files: [
    {
      path: 'Docs/06_Guia_Unity_y_APK_Android.md',
      title: 'Guía de montaje y build APK Android',
      language: 'markdown',
      description: 'Instrucciones completas desde crear el proyecto hasta probar el APK en Android.',
      code: `# Guía Paso a Paso: Montaje en Unity 2022 LTS y Build APK Android

## 1. Crear el proyecto y paquetes oficiales
1. Abre **Unity Hub** → **New Project** → selecciona **2D (URP)** con **Unity 2022.3 LTS** o superior.
2. En **Window → Package Manager**, verifica que estén instalados:
   - \`Universal RP\` (incluido en la plantilla)
   - \`TextMeshPro\` (ejecuta *Import TMP Essentials* la primera vez)
   - \`Input System\` (acepta reiniciar el editor con *Active Input Handling = Input System Package (New)* o *Both*)
3. Copia la carpeta \`Assets/_Project/\` dentro de la carpeta \`Assets/\` de tu proyecto Unity.

## 2. Crear recursos placeholder (listo para ejecutar)
No necesitas arte final para compilar y jugar:
1. Clic derecho en \`Assets/_Project/Art/Placeholders/\` → **Create → 2D → Sprites**:
   - \`Square\` (Tótems Speedy/Mighty, Barricadas, Cofre, celdas 3x3)
   - \`Circle\` (Slime, Sapo Voltio, proyectiles, enemigos base)
   - \`Diamond\` / \`Hexagon\` / \`Triangle\` (unidades Épicas/Legendarias/Míticas)
2. Asigna el color por rareza/elemento desde \`MonsterData\` y \`EnemyData\`.
3. Crea un **ParticleSystem** básico con *Start Size 0.2*, *Start Lifetime 0.4*, *Looping desactivado* para Bola de Fuego, Congelar, Rayo y Reconstruir.

## 3. Crear los ScriptableObjects iniciales
En \`Assets/_Project/Data/\`, usa clic derecho → **Create → SummonersGreed**:
1. **Config → Game Balance Config** (guardar en \`Config/GameBalanceConfig.asset\`).
2. **Data → Monster Data** para cada monstruo (\`slime_verde\`, \`goblin_arquero\`, \`chispita\`, \`totem_speedy\`, \`totem_mighty\`, etc.).
3. **Data → Enemy Data** para Campesino, Leñador, Mago de Hielo, Caballero de Élite y los 3 jefes.
4. **Data → Map Data** para **The King**, **Ragefist Chieftain** y **Joint Revenge** (asigna sus \`waypoints\`, \`barricades\`, \`enemyPool\` y \`mapBoss\`).
5. **Data → Spell Data** para los 4 hechizos (\`Fireball\`, \`Freeze\`, \`Lightning\`, \`RebuildBarricades\`).
6. **Data → Gacha Banner Data** y arrastra todos los \`MonsterData\` a \`monsterPool\`.
7. En la escena \`00_Boot\`, arrastra estos assets al Inspector de **GameManager**.

## 4. Configurar Build Settings (Android API 24+)
1. **File → Build Settings** → añade las 6 escenas en orden exacto:
   \`00_Boot\`, \`01_MainMenu\`, \`02_Battle\`, \`03_Collection\`, \`04_Portal\`, \`05_MapSelect\`.
2. Selecciona la plataforma **Android** → **Switch Platform**.
3. Abre **Project Settings → Player → Android**:
   - **Resolution and Presentation → Default Orientation**: \`Portrait\`
   - **Other Settings → Minimum API Level**: \`Android 7.0 'Nougat' (API level 24)\`
   - **Other Settings → Scripting Backend**: \`IL2CPP\`
   - **Other Settings → Target Architectures**: marca \`ARM64\` (requerido por Google Play) y \`ARMv7\` si pruebas en emuladores antiguos.
   - **Company Name / Product Name / Package Name**: ej. \`com.tuestudio.summonersgreedclone\`.
   - **Compression Method**: \`ASTC\` (o \`ETC2\` para máxima compatibilidad).

## 5. Compilar y probar el APK
1. Activa **Opciones de desarrollador → Depuración USB** en tu móvil Android o abre un emulador (**Android Studio AVD / BlueStacks / MuMu**).
2. En **Build Settings**:
   - Marca **Development Build** únicamente durante pruebas de depuración.
   - Pulsa **Build And Run** (o **Build** para generar \`SummonersGreed.apk\` e instalarlo con \`adb install SummonersGreed.apk\`).
3. Verifica en dispositivo:
   - Escalado correcto en 16:9, 19.5:9 y 20:9 con \`SafeArea\`.
   - Persistencia del JSON al cerrar y reabrir la app (y aparición del popup de recompensa offline si pasan >60 s).
   - Sin caídas de FPS usando *Unity Profiler* o *Android Logcat*.

## 6. Tabla de sustitución de assets finales
| Elemento | Formato recomendado | Resolución / PPU | Notas Android |
|---|---|---|---|
| Monstruos / Tótems | PNG con alpha (Sprite Atlas) | 256×256 px · PPU 100 | Pivot Bottom-Center, compresión ASTC 6x6 |
| Enemigos / Jefes | PNG Sprite Sheet o Spine/PSB | 256×256 (Jefes 512×512) | Empaquetar en SpriteAtlas único para 1 draw call |
| Fondos de mapa | PNG/WebP opaco (sin alpha) | 1080×1920 px | Sin MipMaps, ASTC 8x8 |
| Iconos UI / Hechizos | PNG con alpha o SVG vectorial | 128×128 px | Nine-slice en botones/paneles |
| VFX / Partículas | PNG blanco suave (tint en runtime) | 64×64 – 128×128 px | Material URP/2D/Particles-Unlit |
| Audio SFX / Música | WAV (SFX corto) / OGG Vorbis (Música) | 44.1 kHz Mono/Estéreo | SFX: Decompress On Load · Música: Streaming |

## 7. Limitaciones conocidas y alternativas fiables
- **Reloj offline manipulable**: en este prototipo local usamos \`DateTimeOffset.UtcNow\`. Si luego añades economía competitiva, reemplaza la lectura de hora por un endpoint HTTPS propio con tiempo UTC del servidor.
- **Addressables opcional**: el código funciona con referencias directas en ScriptableObjects; si el catálogo supera los 60 monstruos o 10 mapas, migra \`icon\`/\`previewImage\` a \`AssetReferenceSprite\`.`,
    },
  ],
};
