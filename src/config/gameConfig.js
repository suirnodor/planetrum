// =====================================================================
// gameConfig.js — DATOS DE EQUILIBRIO DEL JUEGO
// ---------------------------------------------------------------------
// Aquí solo hay números, no lógica. Para hacer el juego más fácil o
// difícil se cambian estos valores, sin tocar GameScene.js.
// =====================================================================

// Tamaño "lógico" del juego (vertical). Phaser lo escala a cada pantalla.
export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

// VERSION DEL CODIGO FUENTE. Actualizar en CADA entrega.
// Version anterior: v0.3-C1S (la etiqueta C1R estaba desactualizada).
// C2-C1R1: esfera sin aro, naves mayores, colisiones conservadas.
// C2-C1R: MenuScene independiente, pantalla inicial sin Mercurio.
// C2-C1: plasma y capsula conservados.
// C2-B: salida automatica de la nave y pantalla de victoria redondeada.
// Base: C2-A3 validada; oleadas, colisiones y puntuacion conservadas.
export const GAME_VERSION = 'v0.3-C2-C1R1';

// --- Nave del jugador ---
export const PLAYER = {
  speed: 560,            // Velocidad con teclado (píxeles por segundo)
  dragFactor: 1.0,       // Arrastre táctil: 1.0 = la nave se mueve lo mismo que el dedo
  shieldMax: 3,          // Puntos de escudo
  lives: 3,              // Vidas
  invulnerableMs: 1500,  // Tiempo invulnerable tras recibir un impacto
  respawnMs: 850,        // Pausa antes de reaparecer
  respawnInvulnerableMs: 2000, // Proteccion tras reaparecer
  powerupEveryMs: 22000, // Intervalo provisional para probar power-ups
  fireRateMs: 160,       // Tiempo entre disparos automáticos
  bulletSpeed: 950       // Velocidad de las balas del jugador
};

// --- Enemigo básico (caza) ---
export const ENEMY = {
  hp: 1,                 // B2: el caza naranja cae de un solo impacto
  speedMin: 170,         // Velocidad mínima de bajada
  speedMax: 290,         // Velocidad máxima de bajada
  spawnEveryMs: 850,     // Cada cuánto aparece un enemigo
  score: 100,            // Puntos al destruirlo
  fireEveryMinMs: 1400,  // Tiempo mínimo entre disparos de un enemigo
  fireEveryMaxMs: 2600,  // Tiempo máximo entre disparos de un enemigo
  bulletSpeed: 380       // Velocidad de las balas enemigas
};

// --- Tamaño máximo de los "pools" (reciclado de objetos) ---
// Un pool crea los objetos una vez y los reutiliza: evita tirones.
export const POOLS = {
  playerBullets: 40,
  enemies: 20,
  enemyBullets: 60,
  shieldPowerups: 3
};

// B3: equilibrio separado de la logica. Cada impacto resta 1 de hp.
export const ENEMY_TYPES = {
  caza: { texture: 'shipCaza', hp: 1, score: 100, speed: 270, width: 68, height: 76 },
  wave: { texture: 'shipWave', hp: 2, score: 200, speed: 200, width: 84, height: 78 },
  heavy: { texture: 'shipHeavy', hp: 5, score: 500, speed: 130, width: 110, height: 105 }
};
