CREATE TABLE daily_metrics (
 day TEXT NOT NULL, event TEXT NOT NULL, total INTEGER NOT NULL,
 PRIMARY KEY(day,event)
);
