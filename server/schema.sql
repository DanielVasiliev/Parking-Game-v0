-- One row per board, player and nickname: the best run under that nickname. "player" is a random id made in the player's browser, then "|"
-- and the nickname in small letters. Rows from before version 170 have only the id. It is never sent back out.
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
  device TEXT, -- phone, tablet or computer; empty for scores from before version 100
  replay TEXT, -- its id in the table below
  PRIMARY KEY (board, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS best ON scores (board, score DESC, time, at);
-- The recorded drives of the runs in the top 10. "mark" says which streets it was driven in (js/game/route-mark.js).
CREATE TABLE IF NOT EXISTS replays (
  id TEXT PRIMARY KEY,
  board TEXT NOT NULL,
  mark TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS replays_of_board ON replays (board);
-- A database from before version 100 needs these once:
-- ALTER TABLE scores ADD COLUMN device TEXT;
-- ALTER TABLE scores ADD COLUMN replay TEXT;
