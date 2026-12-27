-- One row per player and board: that player's best run. "player" is a random id made in the player's browser and is never sent back out.
CREATE TABLE IF NOT EXISTS scores (
  board TEXT NOT NULL,
  player TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  park INTEGER NOT NULL,
  clean INTEGER NOT NULL,
  quick INTEGER NOT NULL,
  smooth INTEGER NOT NULL,
  time REAL NOT NULL,
  car TEXT NOT NULL,
  weather TEXT NOT NULL,
  light TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (board, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS best ON scores (board, score DESC, time, at);
