import { getActiveSocket } from '../context/SocketContext.jsx';

/**
 * Access the active singleton socket connection from anywhere in the client.
 */
export const getSocket = () => getActiveSocket();
