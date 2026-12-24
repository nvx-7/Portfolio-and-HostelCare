-- ============================================================
-- HostelCare seed data: demo users + 8 sample complaints.
-- Import AFTER schema.sql. Passwords below are scrypt hashes:
--   student@hostelcare.in / student123   (Rihaan, Room 214)
--   warden@hostelcare.in  / warden123
--   staff@hostelcare.in   / staff123     (also staff2@hostelcare.in)
-- demo accounts - edit name/email here AND in App.jsx demo box.
-- ============================================================
USE hostelcare;                                  -- insert into the hostelcare database

INSERT INTO users (id, name, email, password_hash, role, room_no) VALUES
(1,'Rihaan Dambal','student@hostelcare.in','1b0c0759450c76deb51cad64c5b9aab2:dd99dfe9d03e4047a5c8fe5ec2a912318727dbe86be6ff17de4c75f600e72a69fc31a522b0163194e00c062f3bf5e438427dae7d9265362c712a3e2753727fb3','student',214),
(2,'Dr. Sharada (Warden)','warden@hostelcare.in','32b4d789f1ec10cc599dae8eb6ba67fe:ccac0e6f335b60f33aa5c161b6eeac922da5b43e8daa018f7f1225bfdcfaaf1ad936e85dfbdf4a553fa7bb338eb8e1d5960f93e58ac8939934a925418f96de99','warden',NULL),
(3,'Ramesh Kumar (Maintenance)','staff@hostelcare.in','cdf00e2eeeddc068cfbe60a2e66022a6:e3cc4e4fa8b47162a4f2d1a6d65ad7b569920aef3b5dc72d9a170660c98f496826130a4be5ea6be446202a2e80f6dd65d9bb2adb842fbd8d4235ea3d61e09790','staff',NULL),
(4,'Suresh Patil (Electrician)','staff2@hostelcare.in','cdf00e2eeeddc068cfbe60a2e66022a6:e3cc4e4fa8b47162a4f2d1a6d65ad7b569920aef3b5dc72d9a170660c98f496826130a4be5ea6be446202a2e80f6dd65d9bb2adb842fbd8d4235ea3d61e09790','staff',NULL),
(5,'Naveed Kunnur','naveed@hostelcare.in','1b0c0759450c76deb51cad64c5b9aab2:dd99dfe9d03e4047a5c8fe5ec2a912318727dbe86be6ff17de4c75f600e72a69fc31a522b0163194e00c062f3bf5e438427dae7d9265362c712a3e2753727fb3','student',216);
-- Note: staff2 uses the same hash as staff (password staff123), naveed same as student (student123).

INSERT INTO complaints (code, student_id, assigned_to, title, description, category, priority, room_no, status) VALUES
('HC-2026-1001',1,3,'Tap leaking in bathroom','The bathroom tap leaks continuously and water is wasted the whole day. Please fix the washer.','Plumbing','High',214,'In Progress'),
('HC-2026-1002',1,4,'Fan not working','Ceiling fan stopped working since yesterday. Room becomes very hot at night.','Electrical','Urgent',214,'Assigned'),
('HC-2026-1003',5,NULL,'Wi-Fi very slow in room','Internet speed is very slow in the evening, online classes keep disconnecting.','Internet','Medium',216,'Submitted'),
('HC-2026-1004',1,3,'Broken study chair','One leg of the study chair is broken, cannot sit and study properly.','Furniture','Low',214,'Resolved'),
('HC-2026-1005',5,NULL,'Room cleaning not done','Room and corridor cleaning was not done for the last three days.','Cleaning','Medium',216,'Submitted'),
('HC-2026-1006',1,4,'Tube light flickering','Tube light flickers continuously and hurts the eyes while studying.','Electrical','Medium',214,'In Progress'),
('HC-2026-1007',5,3,'Mess food quality','Dinner quality was very poor this week, many students skipped the meal.','Food','Low',216,'Closed'),
('HC-2026-1008',1,NULL,'Main gate light off','The light near the main gate is off, it is dark and unsafe at night.','Security','High',214,'Submitted');
-- Next new complaint automatically gets HC-2026-1009 (backend counts rows + 1001).

INSERT INTO feedback (complaint_id, student_id, rating, comment) VALUES
(4,1,5,'Chair replaced quickly, thank you!'),
(7,5,4,'Food improved after complaint.');

INSERT INTO notifications (user_id, complaint_id, message) VALUES
(2,3,'New complaint HC-2026-1003 submitted (Internet, Room 216)'),
(3,1,'You were assigned complaint HC-2026-1001'),
(1,4,'Your complaint HC-2026-1004 was resolved');
