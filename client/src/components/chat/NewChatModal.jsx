import React, { useState, useEffect } from 'react';
import { axiosInstance } from '../../lib/axios.js';
import { useChatStore } from '../../store/chatStore.js';
import { Search, UserPlus, X, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

export default function NewChatModal({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [users, setAllUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { onlineUsers, fetchConversations, setActiveConversation } = useChatStore();

  useEffect(() => {
    if (isOpen) {
      loadUsers();
      setQuery('');
    }
  }, [isOpen]);

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get('/users');
      setAllUsers(data.users || []);
      setFilteredUsers(data.users || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!query.trim()) {
      setFilteredUsers(users);
      return;
    }
    const q = query.toLowerCase();
    setFilteredUsers(
      users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
      )
    );
  }, [query, users]);

  const handleSelectUser = async (userId) => {
    setIsSubmitting(true);
    try {
      const { data } = await axiosInstance.post('/conversations', { userId });
      await fetchConversations();
      if (data.conversation) {
        setActiveConversation(data.conversation);
      }
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start chat');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass rounded-2xl max-w-sm w-full p-5 border border-border shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-pulse-400" />
            <h3 className="text-base font-semibold text-primary">Start New Chat</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-muted hover:text-primary hover:bg-hover transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or username…"
            className="w-full pl-9 pr-3 py-2 bg-input border border-border rounded-xl text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500/50"
            autoFocus
          />
        </div>

        {/* User list */}
        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="text-xs text-muted py-4 text-center">Loading users…</p>
          ) : filteredUsers.length === 0 ? (
            <p className="text-xs text-muted py-4 text-center">No users found</p>
          ) : (
            filteredUsers.map((user) => {
              const isUserOnline = onlineUsers.includes(user._id);

              return (
                <button
                  key={user._id}
                  disabled={isSubmitting}
                  onClick={() => handleSelectUser(user._id)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-input transition text-left group"
                >
                  <div className="relative flex-shrink-0">
                    <img
                      src={
                        user.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          user.name
                        )}&background=6366f1&color=fff`
                      }
                      alt={user.name}
                      className="w-10 h-10 rounded-full object-cover border border-border"
                    />
                    {isUserOnline && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-app" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-primary group-hover:text-pulse-300 transition truncate">
                        {user.name}
                      </span>
                      {isUserOnline && (
                        <span className="text-[10px] text-emerald-400 font-semibold">
                          Online
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted truncate">
                      @{user.username} {user.about ? `• ${user.about}` : ''}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
