import React, { useState, useEffect } from 'react';
import { axiosInstance } from '../../lib/axios.js';
import { useChatStore } from '../../store/chatStore.js';
import { Users, X, Search, Check } from 'lucide-react';
import toast from 'react-hot-toast';

export default function NewGroupModal({ isOpen, onClose }) {
  const [groupName, setGroupName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { fetchConversations, setActiveConversation } = useChatStore();

  useEffect(() => {
    if (isOpen) {
      setGroupName('');
      setSearchQuery('');
      setSelectedMembers([]);
      loadUsers();
    }
  }, [isOpen]);

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      const { data } = await axiosInstance.get('/users');
      setAvailableUsers(data.users || []);
    } catch (err) {
      console.error('Failed to load users for group:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelectMember = (user) => {
    if (selectedMembers.some((m) => m._id === user._id)) {
      setSelectedMembers(selectedMembers.filter((m) => m._id !== user._id));
    } else {
      setSelectedMembers([...selectedMembers, user]);
    }
  };

  const removeMemberChip = (userId) => {
    setSelectedMembers(selectedMembers.filter((m) => m._id !== userId));
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      return toast.error('Please enter a group name');
    }
    if (selectedMembers.length === 0) {
      return toast.error('Please select at least one member');
    }

    setIsSubmitting(true);
    try {
      const { data } = await axiosInstance.post('/conversations', {
        isGroup: true,
        name: groupName.trim(),
        memberIds: selectedMembers.map((m) => m._id),
      });

      toast.success(`Group "${groupName}" created!`);
      await fetchConversations();
      if (data.conversation) {
        setActiveConversation(data.conversation);
      }
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create group');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredUsers = availableUsers.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass rounded-2xl max-w-md w-full p-6 border border-border shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-pulse-400" />
            <h3 className="text-base font-semibold text-primary">Create New Group</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-muted hover:text-primary hover:bg-hover transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreateGroup} className="space-y-4">
          {/* Group Name Field */}
          <div>
            <label className="text-xs font-semibold text-secondary block mb-1">
              Group Name *
            </label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. Design Team ⚡"
              maxLength={50}
              className="w-full px-3 py-2 bg-input border border-border rounded-xl text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500/50"
              autoFocus
            />
          </div>

          {/* Selected Chips */}
          {selectedMembers.length > 0 && (
            <div>
              <span className="text-xs font-semibold text-secondary block mb-1.5">
                Selected ({selectedMembers.length}):
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1 bg-input rounded-xl border border-border">
                {selectedMembers.map((member) => (
                  <span
                    key={member._id}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-pulse-500/20 text-pulse-300 border border-pulse-500/30 font-medium"
                  >
                    <span>{member.name}</span>
                    <button
                      type="button"
                      onClick={() => removeMemberChip(member._id)}
                      className="hover:text-primary transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Search Members */}
          <div>
            <label className="text-xs font-semibold text-secondary block mb-1">
              Add Members
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users to add…"
                className="w-full pl-9 pr-3 py-2 bg-input border border-border rounded-xl text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500/50"
              />
            </div>
          </div>

          {/* Member candidate list */}
          <div className="space-y-1 max-h-48 overflow-y-auto pr-1 border border-border rounded-xl p-1 bg-input">
            {isLoading ? (
              <p className="text-xs text-muted py-3 text-center">Loading users…</p>
            ) : filteredUsers.length === 0 ? (
              <p className="text-xs text-muted py-3 text-center">No users found</p>
            ) : (
              filteredUsers.map((user) => {
                const isSelected = selectedMembers.some((m) => m._id === user._id);

                return (
                  <div
                    key={user._id}
                    onClick={() => toggleSelectMember(user)}
                    className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition ${
                      isSelected ? 'bg-pulse-500/15' : 'hover:bg-input'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <img
                        src={
                          user.avatar ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            user.name
                          )}&background=6366f1&color=fff`
                        }
                        alt={user.name}
                        className="w-8 h-8 rounded-full object-cover border border-border"
                      />
                      <div className="truncate">
                        <p className="text-xs font-semibold text-primary truncate">{user.name}</p>
                        <p className="text-[10px] text-muted truncate">@{user.username}</p>
                      </div>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                        isSelected
                          ? 'bg-pulse-500 border-pulse-400 text-white'
                          : 'border-border'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost text-xs py-2 px-4"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !groupName.trim() || selectedMembers.length === 0}
              className="btn-primary text-xs py-2 px-5 disabled:opacity-50"
            >
              {isSubmitting ? 'Creating…' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
