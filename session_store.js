import { DatabaseSync } from 'node:sqlite';
import { chmodSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const json = (value, fallback = null) => {
  if (!value) return fallback;
  try { return JSON.parse(value); } catch { return fallback; }
};

export class SessionStore {
  constructor(path = resolve('data/classroom.sqlite')) {
    this.path = resolve(path);
    mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(this.path);
    chmodSync(this.path, 0o600);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS rooms (
        code TEXT PRIMARY KEY,
        teacher_token TEXT NOT NULL,
        curtains_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS participants (
        token TEXT PRIMARY KEY,
        room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('player', 'cctv')),
        mode TEXT NOT NULL,
        name TEXT,
        seat_json TEXT,
        assigned_seat_json TEXT,
        appearance_json TEXT,
        expires_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS participants_room_idx ON participants(room_code);
    `);
    this.statements = {
      insertRoom: this.db.prepare('INSERT INTO rooms (code, teacher_token, curtains_json, created_at) VALUES (?, ?, ?, ?)'),
      insertParticipant: this.db.prepare(`INSERT INTO participants
        (token, room_code, role, mode, name, seat_json, assigned_seat_json, appearance_json, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(token) DO UPDATE SET room_code=excluded.room_code, role=excluded.role, mode=excluded.mode,
        name=excluded.name, seat_json=excluded.seat_json, assigned_seat_json=excluded.assigned_seat_json,
        appearance_json=excluded.appearance_json, expires_at=excluded.expires_at`),
      updateExpiry: this.db.prepare('UPDATE participants SET expires_at = ? WHERE token = ?'),
      deleteParticipant: this.db.prepare('DELETE FROM participants WHERE token = ?'),
      deleteRoom: this.db.prepare('DELETE FROM rooms WHERE code = ?'),
      updateCurtains: this.db.prepare('UPDATE rooms SET curtains_json = ? WHERE code = ?'),
      listRooms: this.db.prepare('SELECT * FROM rooms'),
      listParticipants: this.db.prepare('SELECT * FROM participants WHERE room_code = ?'),
      expireActiveParticipants: this.db.prepare('UPDATE participants SET expires_at = ? WHERE expires_at IS NULL'),
      deleteExpired: this.db.prepare('DELETE FROM participants WHERE expires_at IS NOT NULL AND expires_at <= ?'),
    };
  }

  createRoom(room) {
    this.statements.insertRoom.run(room.code, room.teacher.token, JSON.stringify(room.curtains), Date.now());
  }

  saveParticipant(slot) {
    this.statements.insertParticipant.run(
      slot.token, slot.room.code, slot.role, slot.mode || 'auto', slot.name || null,
      slot.seat ? JSON.stringify(slot.seat) : null,
      slot.assignedSeat ? JSON.stringify(slot.assignedSeat) : null,
      slot.appearance ? JSON.stringify(slot.appearance) : null,
      slot.expiresAt ?? null,
    );
  }

  setParticipantExpiry(slot, expiresAt) {
    slot.expiresAt = expiresAt;
    this.statements.updateExpiry.run(expiresAt, slot.token);
  }

  saveCurtains(room) {
    this.statements.updateCurtains.run(JSON.stringify(room.curtains), room.code);
  }

  removeParticipant(slot) {
    this.statements.deleteParticipant.run(slot.token);
  }

  removeRoom(room) {
    this.statements.deleteRoom.run(room.code);
  }

  restore(now, participantTtl) {
    this.statements.deleteExpired.run(now);
    this.statements.expireActiveParticipants.run(now + participantTtl);
    return this.statements.listRooms.all().map(record => ({
      code: record.code,
      teacherToken: record.teacher_token,
      curtains: json(record.curtains_json, [true, true, true, true]),
      participants: this.statements.listParticipants.all(record.code).map(row => ({
        token: row.token,
        role: row.role,
        mode: row.mode,
        name: row.name,
        seat: json(row.seat_json),
        assignedSeat: json(row.assigned_seat_json),
        appearance: json(row.appearance_json),
        expiresAt: row.expires_at,
      })),
    }));
  }

  close() { this.db.close(); }
}
