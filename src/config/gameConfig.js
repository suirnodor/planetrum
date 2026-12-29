// =====================================================================
// gameConfig.js — DATOS DE EQUILIBRIO DEL JUEGO
// ---------------------------------------------------------------------
// Aquí solo hay números, no lógica. Para hacer el juego más fácil o
// difícil se cambian estos valores, sin tocar GameScene.js.
// =====================================================================

// Tamaño "lógico" del juego (vertical). Phaser lo escala a cada pantalla.
export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

// Versión visible en pantalla (debe coincidir con el commit de Git).
export const GAME_VERSION = 'v0.2-A';

// --- Nave del jugador ---
export const PLAYER = {
  speed: 560,            // Velocidad con teclado (píxeles por segundo)
  dragFactor: 1.0,       // Arrastre táctil: 1.0 = la nave se mueve lo mismo que el dedo
  shieldMax: 3,          // Puntos de escudo
  lives: 3,              // Vidas
  invulnerableMs: 1500,  // Tiempo invulnerable tras recibir un impacto
  respawnMs: 850,        // Pausa de la explosion antes de reaparecer
  respawnInvulnerableMs: 2000, // Proteccion tras reaparecer
  powerupEveryMs: 22000, // Intervalo inicial de prueba para power-ups
  fireRateMs: 160,       // Tiempo entre disparos automáticos
  bulletSpeed: 950       // Velocidad de las balas del jugador
};

// --- Enemigo básico (caza) ---
export const ENEMY = {
  hp: 2,                 // Impactos necesarios para destruirlo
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
