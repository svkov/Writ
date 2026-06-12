export const BATTLE_GROUND_TOP_Y = 120;

export interface BattleBackgroundLayout {
  groundTopY: number;
  groundNearY: number;
  skyBottomY: number;
  horizonGlowY: number;
  midgroundTopY: number;
  midgroundBottomY: number;
  fogBaseY: number;
}

export interface ContactShadowShape {
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  alpha: number;
}

interface TransformLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getBattleBackgroundLayout(
  screenWidth: number,
  screenHeight: number,
  groundTopY = BATTLE_GROUND_TOP_Y,
): BattleBackgroundLayout {
  const slopeDepth = Math.max(90, Math.min(screenWidth * 0.12, 180));
  return {
    groundTopY,
    groundNearY: Math.max(groundTopY + slopeDepth, screenHeight),
    skyBottomY: Math.max(54, groundTopY - 28),
    horizonGlowY: groundTopY - 10,
    midgroundTopY: Math.max(groundTopY - 12, 48),
    midgroundBottomY: groundTopY + Math.min(screenHeight * 0.2, 130),
    fogBaseY: groundTopY + Math.min(screenHeight * 0.42, 230),
  };
}

export function getContactShadowShape(transform: TransformLike): ContactShadowShape {
  return {
    centerX: transform.x + transform.width * 0.5,
    centerY: transform.y + transform.height * 0.95,
    radiusX: transform.width * 0.28,
    radiusY: Math.max(6, transform.height * 0.08),
    alpha: 0.25,
  };
}
