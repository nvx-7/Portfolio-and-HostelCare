-- ============================================================
-- HostelCare database schema (MySQL 8 / MariaDB 10.4+)
-- Team: Rihaan Dambal (01FE26BCS707) + Naveed Kunnur (01FE26BCS710) + Amogh Jaligidad (01FE26BCS709)
-- Course: Software Engineering [26ECSC204], Dr. Sharada K S
-- HOW TO USE: XAMPP -> start MySQL -> phpMyAdmin -> Import -> this file.
--             Then import seed.sql. (seed.js does the same from Node.)
-- database name is hostelcare (also in backend/.env DB_NAME)
-- ============================================================

CREATE DATABASE IF NOT EXISTS hostelcare;      -- create the database if it does not exist yet
USE hostelcare;                                  -- select it so the tables below are created inside it

-- Drop in child-first order so re-importing never fails on foreign keys.
DROP TABLE IF EXISTS notifications;              -- notifications point to users + complaints, drop first
DROP TABLE IF EXISTS feedback;                   -- feedback points to complaints + users
DROP TABLE IF EXISTS complaints;                 -- complaints point to users
DROP TABLE IF EXISTS users;                      -- users is the parent table, drop last

-- ------------------------------------------------------------
-- users: one row per person. role decides what they can do.
-- roles are student / warden / staff (ENUM below)
-- ------------------------------------------------------------
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,                    -- unique number for each user, auto-generated
  name          VARCHAR(80)  NOT NULL,                             -- full name shown in the app
  email         VARCHAR(120) NOT NULL UNIQUE,                      -- login id; UNIQUE stops duplicate accounts
  password_hash VARCHAR(255) NOT NULL,                             -- scrypt hash "salt:hash", never the plain password
  role          ENUM('student','warden','staff') NOT NULL DEFAULT 'student', -- permission level of this user
  room_no       INT NULL,                                          -- hostel room (students only), NULL for warden/staff
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP                -- when the account was created
) ENGINE=InnoDB;                                                   -- InnoDB = supports foreign keys + transactions

-- ------------------------------------------------------------
-- complaints: one row per complaint raised by a student.
-- status lifecycle: Submitted -> Assigned -> In Progress -> Resolved
--                   -> Closed, or Reopened if the student is unhappy.
-- categories / priorities / statuses are ENUMs below
-- ------------------------------------------------------------
CREATE TABLE complaints (
  id           INT AUTO_INCREMENT PRIMARY KEY,                     -- internal numeric id
  code         VARCHAR(20) NOT NULL UNIQUE,                        -- public id shown to users, e.g. HC-2026-1009
  student_id   INT NOT NULL,                                       -- who raised it (FK to users)
  assigned_to  INT NULL,                                           -- staff member assigned by warden (FK to users)
  title        VARCHAR(80) NOT NULL,                               -- short heading, validated 5-80 chars in backend
  description  VARCHAR(500) NOT NULL,                              -- full details, validated 10-500 chars in backend
  category     ENUM('Plumbing','Electrical','Furniture','Cleaning','Internet','Food','Security','Other')
               NOT NULL DEFAULT 'Other',                           -- type of problem, used for analytics + filtering
  priority     ENUM('Low','Medium','High','Urgent') NOT NULL DEFAULT 'Medium', -- how urgent it is
  room_no      INT NOT NULL,                                       -- room where the problem is, validated 1-999
  status       ENUM('Submitted','Assigned','In Progress','Resolved','Closed','Reopened')
               NOT NULL DEFAULT 'Submitted',                       -- current stage in the lifecycle
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,                -- when the complaint was raised
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
               ON UPDATE CURRENT_TIMESTAMP,                        -- auto-updates on every status change
  CONSTRAINT fk_complaint_student FOREIGN KEY (student_id)  REFERENCES users(id), -- student must exist
  CONSTRAINT fk_complaint_staff   FOREIGN KEY (assigned_to) REFERENCES users(id), -- staff must exist
  INDEX idx_complaints_status (status),                            -- fast filter by status (warden dashboard)
  INDEX idx_complaints_student (student_id),                       -- fast "my complaints" list
  INDEX idx_complaints_category (category)                         -- fast analytics grouping by category
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- feedback: student rating after a complaint is resolved.
-- ------------------------------------------------------------
CREATE TABLE feedback (
  id           INT AUTO_INCREMENT PRIMARY KEY,                     -- unique feedback id
  complaint_id INT NOT NULL,                                       -- which complaint (FK)
  student_id   INT NOT NULL,                                       -- who gave the feedback (FK)
  rating       TINYINT NOT NULL,                                   -- 1 to 5 stars, validated in backend
  comment      VARCHAR(300) NULL,                                  -- optional written feedback
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,                -- when feedback was given
  CONSTRAINT fk_feedback_complaint FOREIGN KEY (complaint_id) REFERENCES complaints(id),
  CONSTRAINT fk_feedback_student   FOREIGN KEY (student_id)   REFERENCES users(id),
  CONSTRAINT chk_rating CHECK (rating BETWEEN 1 AND 5)             -- database itself rejects rating outside 1-5
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- notifications: in-app alerts (assigned, resolved, reopened...).
-- ------------------------------------------------------------
CREATE TABLE notifications (
  id           INT AUTO_INCREMENT PRIMARY KEY,                     -- unique notification id
  user_id      INT NOT NULL,                                       -- who should see it (FK)
  complaint_id INT NULL,                                           -- related complaint, if any (FK)
  message      VARCHAR(255) NOT NULL,                              -- text shown in the bell panel
  is_read      TINYINT(1) NOT NULL DEFAULT 0,                      -- 0 = unread, 1 = read
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,                -- when it was created
  CONSTRAINT fk_notif_user      FOREIGN KEY (user_id)      REFERENCES users(id),
  CONSTRAINT fk_notif_complaint FOREIGN KEY (complaint_id) REFERENCES complaints(id),
  INDEX idx_notif_user (user_id, is_read)                          -- fast unread-count query for the bell badge
) ENGINE=InnoDB;
