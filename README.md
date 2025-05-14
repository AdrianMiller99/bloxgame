# Workshop Web

Semester: FS25

Group Number: 1

Students:
- 1 Adrian Miller
- 2 Marco Worni
- 3 Shukanand Ananthavel
  
## Project Idea

# **PvP Tetris Game**

## **Project Overview**
This project is a multiplayer PvP Tetris game where players compete by sending lines to their opponents whenever they clear multiple lines at once. In classic Tetris fashion, the game is over and lost when a player's board is filled all the way to the top. The game is designed to be smooth, scalable, and feature-rich, supporting multiple simultaneous games with real-time communication.

## **Tech Stack**
- **Frontend:** React + JavaScript (Vite)
- **Backend:** Node.js + Express
- **Database:** PostgreSQL (for storing high scores and other persistent data)
- **Real-time Communication:** WebSockets
- **Authentication:** OAuth (Google/GitHub) and guest accounts (with room to add JWT authentication later)
- **Hosting:** TBD (e.g., SwitchEngine or another cloud provider)

## **Game Design Decisions**
- **Multiplayer Mode:** Player vs Player (**Garbage Attack Mode**) – clearing multiple lines sends lines to the opponent.
- **Lobby System:**
  - Home screen displays available lobbies in a list format.
  - Users can **create** or **join** a lobby.
- **Real-time Updates:** WebSockets will handle live communication between players and the server.
- **User Authentication:**
  - **Guest Accounts**: Quick access without login.
  - **OAuth (Google/GitHub Login)**: Secure and easy authentication.
  - **JWT Authentication (Future Consideration)**: Optional for users who prefer email/password login.
- **Game UI:**
  - Initially, only the player's Tetris board is displayed.
  - Later, we may implement a **split-screen** format to display both players' boards.

## **Scalability Considerations**
- The system should handle **multiple concurrent games** without performance issues.
- Efficient WebSocket event handling and database optimization will ensure smooth performance.
- Future-proofing the architecture for potential matchmaking and PvE (AI opponents).

## Notes

This README serves as a foundation for the project. As we progress, we will update it with more details on implementation and deployment strategies.
