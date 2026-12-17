1. Project Overview
StudyBuddy is a web based academic management application designed to help students organize their courses, manage assignments, and prioritize academic responsibilities. Its goal is to reduce the difficulty of managing multiple classes and upcoming deadlines.

3. Major Components
- Frontend (React/TypeScript): Provides the dashboard, course management, weekly planner, search functionality, and task management interface.
- Backend (Node.js/Express): Handles API requests, user authentication, and communication between the frontend and database.
- Database (SQLite): Stores student accounts, courses, assignments, and grades.
- Task Ranking System: Automatically prioritizes assignments based on deadlines, estimated completion time, and academic importance.
- Hosting (Railway): Makes the application publicly accessible without requiring students to run it locally.
- 
3. How to Use the Application
- Access the website through its deployed URL : https://studybuddyserver-production.up.railway.app/
- Create an account or log in.
- Manually add courses, assignments, deadlines, and estimated completion times.
- View automatically prioritized assignments and weekly schedules.
- Manually rearrange assignments based on personal preferences.
- Close and reopen the website without losing saved information.
- OR if trying to run it locally, use the following commands : npm install , npm run dev
- 
4. Current State and Limitations
- The application is functional, deployed, and accessible online.
- Student information is persistently stored in a database.
- Students must manually enter their courses and assignments.
- University services such as Self Service and Canvas are not currently integrated.
- Automatic assignment rankings may not always reflect individual student preferences.
- Future university integrations may require additional permissions, security measures, and API access.
- 
5. Team Members and Contributions
Viet Hoang (Task Ranking and User Experience)
- Developed the assignment prioritization system.
- Implemented search functionality and dark/light mode.
- Improved website navigation and usability.
Shreeyas (Database and Frontend)
- Developed and integrated the database.
- Implemented persistent student data storage.
- Contributed to frontend and backend functionality.
Steve (API, Server, and Frontend)
- Developed API communication between the frontend and backend.
- Configured the server and deployed the application online.
- Implemented interactive frontend components and backend functionality.
