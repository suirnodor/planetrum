// =====================================================================
// main.js — PUNTO DE ENTRADA
// Crea el juego Phaser con su configuración general.
// =====================================================================
import Phaser from 'phaser';
import './style.css';
import { GAME_WIDTH, GAME_HEIGHT } from './config/gameConfig.js';
import GameScene from './scenes/GameScene.js';
import MenuScene from './scenes/MenuScene.js';

const config = {
  type: Phaser.AUTO,            // WebGL si está disponible; si no, Canvas
  parent: 'game',               // Id del <div> de index.html
  backgroundColor: '#05060f',   // Negro azulado del espacio
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  scale: {
    mode: Phaser.Scale.FIT,               // Escala sin deformar (bandas si sobra espacio)
    autoCenter: Phaser.Scale.CENTER_BOTH  // Centrado en la pantalla
  },
  physics: {
    default: 'arcade',          // Física simple y rápida, ideal para shooters
    arcade: { debug: false }    // true = dibuja las cajas de colisión (útil para depurar)
  },
  scene: [MenuScene, GameScene]
};

new Phaser.Game(config);
