# Workshop Web

Semester: FS25

Group Number: 1

Students:
- 1 Adrian Miller
- 2 Marco Worni
- 3 Shukanand Ananthavel
  
## Project Idea

# **Co-op Tetris Game**

## **Project Overview**
This project is a multiplayer co-op Tetris game where two players work together to achieve the highest possible score. Players are controlling the same piece, with one player handling movement and the other handling rotation and hard drop. The game is designed to be smooth, scalable, and feature-rich, supporting multiple simultaneous games with real-time communication.

## **Tech Stack**
- **Frontend:** React + JavaScript (Vite)
- **Backend:** Node.js + Express
- **Database:** PostgreSQL (for storing high scores and other persistent data)
- **Real-time Communication:** WebSockets
- **Authentication:** OAuth (Google/GitHub) and guest accounts (with room to add JWT authentication later)
- **Hosting:** TBD (e.g., SwitchEngine or another cloud provider)

## **Game Design Decisions**
- **Multiplayer Mode:** Co-op Mode – two players work together, each controlling different aspects of the same piece:
  - **Movement Player:** Controls left/right movement
  - **Rotation Player:** Controls piece rotation and hard drop
- **Lobby System:**
  - Home screen displays available lobbies in a list format.
  - Users can **create** or **join** a lobby.
  - Players can choose their preferred control scheme (movement or rotation).
- **Real-time Updates:** WebSockets handle live communication between players and the server. This is done via Supabase Channels.
- **User Authentication:**
  - **Guest Accounts**: Quick access without login.
  - **OAuth (Google/GitHub Login)**: Secure and easy authentication.
  - **JWT Authentication (Future Consideration)**: Optional for users who prefer email/password login.
- **Game UI:**
  - Displays a single Tetris board that both players control together.
  - Shows current score and game status.
  - Indicates the player's control scheme.

## **Scalability Considerations**
- The system handles **multiple concurrent games** without performance issues.
- Efficient WebSocket event handling and database optimization ensure smooth performance.

## Notes

This README serves as a foundation for the project. As we progress, we will update it with more details on implementation and deployment strategies.
