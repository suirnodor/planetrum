# PLANETRUM — Documento de diseño (GDD) v1.0
**Estado:** CONGELADO (aprobado por Pere el 29/12/2026)
**Marca:** Suirnodor Games · **Nombre:** Planetrum (✅ verificado por Pere en Google Play y TMview, 29/12/2026)
**Subtítulo:** CA «Viatge a la Terra» · ES «Viaje a la Tierra» · EN «Journey Home»

> Regla: cualquier cambio en este documento se anota en el apartado 12 (registro de cambios) y se valora antes de programarlo.

## 1. Concepto
Shooter de naves espaciales con scroll vertical, inspirado en el género arcade clásico (sin usar nombres, gráficos ni sonidos de ningún juego existente).
Una piloto sale de Mercurio y cruza el sistema solar para volver a la Tierra.

## 2. Bucle de juego
Nivel (2–4 min) → créditos → hangar (mejorar y equipar) → siguiente nivel.

## 3. Controles
| Plataforma | Movimiento | Disparo | Bomba | Pausa |
|---|---|---|---|---|
| Móvil | Arrastre relativo (la nave no queda bajo el dedo) | Automático siempre | Botón abajo a la derecha | Botón ⏸ arriba |
| PC | Flechas / WASD (ratón opcional) | Automático siempre | X o Shift | P o Esc |

## 4. Supervivencia
- Escudo de 3 puntos, recarga lenta sin impactos.
- 3 vidas por nivel.
- Invulnerabilidad de 1,5 s tras un impacto (la nave parpadea).
- Si se pierden todas las vidas: se reinicia el nivel y se conservan los créditos ganados.

## 5. Mundos
**Versión 1.0:** Mercurio, Venus y Marte (4 niveles cada uno: 3 normales + 1 de jefe).
**Actualizaciones:** Júpiter–Saturno → Urano–Neptuno → Tierra (final).

| # | Mundo | Identidad visual | Obstáculo | Jefe | Versión |
|---|---|---|---|---|---|
| 1 | Mercurio | Naranja/blanco, sol gigante | Llamaradas con aviso previo | Forja orbital | 1.0 |
| 2 | Venus | Amarillo verdoso, nubes | Nubes ácidas (visión reducida, daño leve) | Medusa de gas | 1.0 |
| 3 | Marte | Rojo, polvo | Tormentas que empujan la nave | Excavadora blindada | 1.0 |
| 4 | Júpiter | Bandas marrones | Gravedad hacia la gran mancha | Tormenta viva | Futura |
| 5 | Saturno | Dorado | Asteroides de los anillos | Estación de los anillos | Futura |
| 6 | Urano | Cian pálido | Hielo que ralentiza los disparos | Cristal rotatorio | Futura |
| 7 | Neptuno | Azul oscuro | Vientos y zonas oscuras | Leviatán abisal | Futura |
| 8 | Tierra | Azul/verde | Combinación de todos | Nave nodriza (3 fases) | Futura |

## 6. Enemigos (comportamientos reutilizables)
Caza · Ondulante · Kamikaze · Torreta · Formación · Pesado.
Cada mundo los reutiliza con aspecto y combinaciones propias.

## 7. Hangar, armas y economía
Ranuras: Principal (1) · Secundaria (2) · Módulo (1).

| Arma / módulo | Ranura | Desbloqueo | En 1.0 |
|---|---|---|---|
| Cañón láser | Principal | Inicio | Sí |
| Disparo triple | Principal | Mercurio | Sí |
| Misiles teledirigidos | Secundaria | Venus | Sí |
| Rayo continuo | Principal | Marte | Sí |
| Escudo reforzado | Módulo | Venus | Sí |
| Motor rápido | Módulo | Marte | Sí |
| Dron auxiliar | Secundaria | Júpiter | Futura |
| Bomba de pantalla | Secundaria | Saturno | Futura |
| Imán de créditos | Módulo | Futuro | Futura |

- 5 niveles de mejora por arma; el coste crece ×1,6 por nivel.
- Moneda: créditos, solo se ganan jugando. Sin compras reales.
- Los niveles se pueden repetir para ganar créditos, con límite (valor a definir al equilibrar).
- Power-ups durante el nivel: mejora temporal del disparo, recarga de escudo y créditos extra.

## 8. Dificultad (valores iniciales, se ajustan en pruebas)
| Parámetro | Mercurio | Venus | Marte |
|---|---|---|---|
| Vida de los enemigos (×) | 1,0 | 1,3 | 1,6 |
| Velocidad de las balas enemigas (×) | 1,0 | 1,1 | 1,2 |
| Enemigos simultáneos (máx.) | 8 | 10 | 12 |
| Escudo de la nave | 3 | 3 | 3 |

Herramienta de depuración (desde la Fase 2): saltar a cualquier nivel con la nave mejorada a un nivel concreto.

## 9. Estilo visual, efectos y audio
- Gráficos vectoriales "neón" propios, sin recursos de terceros.
- Efectos: explosiones con partículas, sacudida de cámara, destellos, estelas de motor, parpadeo al recibir daño, números de daño/créditos, mensajes en pantalla, cámara lenta breve al vencer a un jefe.
- Calidad gráfica Alta/Baja (en Baja hay menos partículas y sin brillo).
- Audio: solo CC0 verificable o generado (jsfxr). Todo se registra en CREDITS.md.
- Botón de silencio.

## 10. Técnica
- Phaser 3 (versión fijada) + JavaScript + Vite.
- Zona lógica de 720×1280 en vertical; en el PC se centra con bandas laterales.
- Pooling de balas, enemigos y partículas desde la Fase 1.
- Datos (armas, enemigos, mundos, oleadas) en archivos separados del código, con validación automática del formato.
- Guardado en localStorage con saveVersion: progreso, créditos, armas, hangar, idioma, calidad y silencio.
- Idiomas: CA (por defecto), ES y EN, con selector de globo.
- Menú principal: botón Privacitat / Privacidad / Privacy desde la v0.1.
- Carpetas: D:\Pere\Juego\Planetrum (web) · D:\Pere\Juego\Planetrum-Android (Capacitor).
- Windows: se decidirá en la Fase 9.

## 11. Monetización futura (NO implementar)
Hueco reservado y oculto en el hangar: «Doblar créditos del último nivel (anuncio con recompensa)». No habrá anuncios durante la partida. Si se activa: actualizar la política de privacidad, la Seguridad de los datos y la declaración de anuncios. Público de 13 años en adelante.

## 12. Registro de cambios
| Fecha | Cambio | Aprobado |
|---|---|---|
| 29/12/2026 | Versión inicial congelada | Pere |
| 29/12/2026 | Nombre cambiado de «Retorn» (registrado en TMview) a «Planetrum» | Pere |
