const boxes = [];
const seatKey = seat => seat ? `${seat.x},${seat.z}` : null;

export const CLASSROOM_AVATAR_SCALE = 0.09;
export const CLASSROOM_SEAT_HEIGHT = 0.48;
export const CLASSROOM_REAR_Z = 10.5;
export const TEACHING_PLATFORM_HEIGHT = 0.42;
export const TEACHING_PLATFORM_END_Z = -4.3;
export const TEACHING_RAMP_END_Z = -3.15;
export const STUDENT_ROW_OFFSET = 2.25;
export const SEATED_AVATAR_ROOT_Y = CLASSROOM_SEAT_HEIGHT - 2.85 * CLASSROOM_AVATAR_SCALE;
export const TEACHER_SEATED_AVATAR_ROOT_Y = TEACHING_PLATFORM_HEIGHT + SEATED_AVATAR_ROOT_Y;

function addBox(x, y, z, sx, sy, sz, seat = null) {
  const box = {
    minX: x - sx / 2, maxX: x + sx / 2,
    minZ: z - sz / 2, maxZ: z + sz / 2,
    minY: y - sy / 2, maxY: y + sy / 2,
    seatKey: seatKey(seat),
  };
  if (box.minY < 1.65 && box.maxY > 0) boxes.push(box);
}

// Match the classroom furniture geometry in main.js. Chair parts carry their
// seat key so a joining player can walk into its assigned chair on arrival.
addBox(4.9, 0.92 + TEACHING_PLATFORM_HEIGHT, -4.7, 1.5, 0.15, 0.85);
for (const x of [4.3, 5.5]) for (const z of [-5, -4.4]) addBox(x, 0.43 + TEACHING_PLATFORM_HEIGHT, z, 0.09, 0.85, 0.09);
const teacherSeat = { x: 4.9, z: -5.75 };
addBox(4.9, 0.48 + TEACHING_PLATFORM_HEIGHT, -5.75, 0.78, 0.1, 0.68, teacherSeat);
addBox(4.9, 0.88 + TEACHING_PLATFORM_HEIGHT, -6.05, 0.78, 0.72, 0.1, teacherSeat);
for (const dx of [-0.31, 0.31]) for (const z of [-6, -5.5]) addBox(4.9 + dx, 0.24 + TEACHING_PLATFORM_HEIGHT, z, 0.055, 0.48, 0.055, teacherSeat);

export const studentSeats = [];
for (const rowZ of [-4.3, -2.15, 0, 2.15, 4.3].map(z => z + STUDENT_ROW_OFFSET)) {
  for (const x of [-3.3, -1.1, 1.1, 3.3]) {
    addBox(x, 0.83, rowZ, 1.55, 0.12, 0.85);
    for (const dx of [-0.62, 0.62]) for (const dz of [-0.3, 0.3]) addBox(x + dx, 0.42, rowZ + dz, 0.07, 0.78, 0.07);
    const seat = { x, z: rowZ + 0.78, yaw: 0 };
    studentSeats.push(seat);
    addBox(x, 0.48, seat.z, 0.74, 0.1, 0.62, seat);
    addBox(x, 0.88, rowZ + 1.08, 0.74, 0.72, 0.1, seat);
    for (const dx of [-0.29, 0.29]) for (const dz of [0.53, 1.02]) addBox(x + dx, 0.24, rowZ + dz, 0.055, 0.48, 0.055, seat);
  }
}

const allSeats = [...studentSeats, { ...teacherSeat, yaw: Math.PI }];
export function isSeatPosition(x, z, tolerance = 0.08) {
  return allSeats.some(seat => Math.hypot(x - seat.x, z - seat.z) <= tolerance);
}

export function findSeatPosition(x, z, tolerance = 0.08) {
  let nearest = null;
  let nearestDistance = tolerance;
  for (const seat of allSeats) {
    const distance = Math.hypot(x - seat.x, z - seat.z);
    if (distance <= nearestDistance) {
      nearest = seat;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function canWalkTo(x, z, radius = 0.28, ignoredSeat = null) {
  const ignoredKey = seatKey(ignoredSeat);
  return !boxes.some(box => {
    if (ignoredKey && box.seatKey === ignoredKey) return false;
    const nearestX = Math.max(box.minX, Math.min(x, box.maxX));
    const nearestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
    return (x - nearestX) ** 2 + (z - nearestZ) ** 2 < radius ** 2;
  });
}

export function findSeatExitPosition(seat) {
  if (!seat) return null;
  const aisleAngle = seat.x < 0 ? 0 : Math.PI;
  const angleOffsets = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, 3 * Math.PI / 4, -3 * Math.PI / 4, Math.PI];
  for (const distance of [0.72, 0.85, 1, 1.2, 1.5, 1.8]) {
    for (const offset of angleOffsets) {
      const angle = aisleAngle + offset;
      const x = seat.x + Math.cos(angle) * distance;
      const z = seat.z + Math.sin(angle) * distance;
      if (x < -5.55 || x > 5.55 || z < -6.55 || z > CLASSROOM_REAR_Z - 0.45) continue;
      if (canWalkTo(x, z)) return { x, z };
    }
  }
  return null;
}
