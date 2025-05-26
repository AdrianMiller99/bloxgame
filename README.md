# Workshop Web

Semester: FS25

Group Number: 1

Students:
- 1 Adrian Miller
- 2 Marco Worni
- 3 Shukanand Ananthavel

## Important for Running Locally

**⚠️ Environment Configuration Required**

To run this project locally, you need **two separate `.env` files**:

1. **Backend Environment File**: A `.env` file must be placed in the `backend/` folder
2. **Frontend Environment File**: A `.env` file must be placed in the `tetris-app/` folder

These files contain sensitive configuration data including database credentials, API keys, and authentication secrets that are required for the application to function properly.

**For Professor König**: If you need to run this project locally and require the contents of these `.env` files, please contact Adrian Miller at **adrian.miller@students.fhnw.ch** via email.

Also, you'll need to make sure to isntall all necessary npm packages. To do that just open up the `backend/` folder and enter `npm install`. Then do the same for the `tetris-app/` folder which is where our frontend is.
Now you just need to start the backend and the frontend by running `npm run dev` in their respective folders.
  
## Important Information for Grader (Professor König)

**⚠️ Special Features & Implementation Details**

This section highlights important features and implementation details:

### Browser Window Close Handling
Following our feedback discussion with Professor König, we implemented a `beforeunload` event handler that ensures proper cleanup when users close their browser window during an active game. This logic can be found in:
- **File**: `tetris-app/src/components/TetrisBoard.jsx`
- **Lines**: 363-399

The implementation shows a confirmation dialog and attempts to gracefully end the game when the browser window is being closed.

### Features Demonstrated in Class (26.05.2025) but Worth Highlighting

During our in-class demonstration, we may not have had time to showcase all features. Here are important functionalities that demonstrate the completeness of our implementation:

1. **User Profile Management**: Users can change their username by clicking on their avatar in the upper right corner and selecting "Profile"

2. **Automatic Lobby Cleanup**: 
   - Lobbies are automatically closed and disappear from the lobby list when the last player leaves
   - Lobbies are automatically closed after a game concludes, requiring players to create a new lobby for subsequent games

3. **Dynamic Host Transfer**: If the lobby host leaves and there is a second player in the lobby, that second player automatically becomes the new lobby host with full game control privileges

4. **Real-time Synchronization**: All lobby and game state changes are broadcast in real-time using Supabase channels, ensuring all connected clients stay synchronized

## Project Idea

# **Co-op Tetris Game**

## **Project Overview**
This project is a multiplayer co-op Tetris game where two players work together to achieve the highest possible score. Players are controlling the same piece, with one player handling movement and the other handling rotation and hard drop. The game is designed to be smooth, supporting multiple simultaneous games with real-time communication.

## **Tech Stack**
- **Frontend:** React + JavaScript (Vite)
- **Backend:** Node.js + Express
- **Database:** PostgreSQL (for storing high scores and other persistent data)
- **Real-time Communication:** WebSockets via Supabase Channels
- **Authentication:** OAuth (Google/GitHub) via Supabase
- **Hosting:** SwitchEngine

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
  - **OAuth (Google/GitHub Login)**: Secure and easy authentication.
- **Game UI:**
  - Displays a single Tetris board that both players control together.
  - Shows current score and game status.
  - Indicates the player's control scheme.

## **Scalability Considerations**
- The system handles **multiple concurrent games** without performance issues.
- Efficient WebSocket event handling and database optimization ensure smooth performance.


