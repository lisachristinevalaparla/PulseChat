import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { axiosInstance } from '../../lib/axios.js';
import { useAuthStore } from '../../store/authStore.js';
import { useChatStore } from '../../store/chatStore.js';
import {
  X,
  Users,
  ShieldCheck,
  UserPlus,
  UserMinus,
  LogOut,
  Search,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function GroupInfoDrawer({ isOpen, onClose }) {
  const { authUser } = useAuthStore();
  const {
    activeConversation,
    setActiveConversation,
    fetchConversations,
    onlineUsers,
  } = useChatStore();

  const [allUsers, setAllUsers] = useState([]);
  const [searchAddQuery, setSearchAddQuery] = useState('');
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadAllUsers();
      setIsAddingMember(false);
      setSearchAddQuery('');
    }
  }, [isOpen]);

  const loadAllUsers = async () => {
    try {
      const { data } = await axiosInstance.get('/users');
      setAllUsers(data.users || []);
    } catch {
      // non-blocking
    }
  };

  if (!isOpen || !activeConversation || !activeConversation.isGroup) return null;

  const isAdmin =
    (activeConversation.admin?._id || activeConversation.admin)?.toString() ===
    authUser?._id?.toString();

  const participants = activeConversation.participants || [];

  // Filter users eligible to be added (not currently members)
  const currentMemberIds = participants.map((p) => (p._id || p).toString());
  const eligibleUsers = allUsers.filter(
    (u) =>
      !currentMemberIds.includes(u._id.toString()) &&
      (!searchAddQuery.trim() ||
        u.name.toLowerCase().includes(searchAddQuery.toLowerCase()) ||
        u.username.toLowerCase().includes(searchAddQuery.toLowerCase()))
  );

  // Add Member
  const handleAddMember = async (userId) => {
    setIsSubmitting(true);
    try {
      const { data } = await axiosInstance.patch(
        `/conversations/${activeConversation._id}/add-members`,
        { userId }
      );
      toast.success('Member added');
      await fetchConversations();
      if (data.conversation) {
        setActiveConversation(data.conversation);
      }
      setIsAddingMember(false);
      setSearchAddQuery('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add member');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Remove Member
  const handleRemoveMember = async (userId, memberName) => {
    if (!window.confirm(`Remove ${memberName} from this group?`)) return;

    setIsSubmitting(true);
    try {
      const { data } = await axiosInstance.patch(
        `/conversations/${activeConversation._id}/remove-member`,
        { userId }
      );
      toast.success(`${memberName} removed from group`);
      await fetchConversations();
      if (data.conversation) {
        setActiveConversation(data.conversation);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove member');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Leave Group
  const handleLeaveGroup = async () => {
    if (!window.confirm('Are you sure you want to leave this group?')) return;

    setIsSubmitting(true);
    try {
      await axiosInstance.post(`/conversations/${activeConversation._id}/leave`);
      toast.success('You have left the group');
      onClose();
      setActiveConversation(null);
      await fetchConversations();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to leave group');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-xs">
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 220 }}
          className="w-full sm:w-96 bg-sidebar border-l border-border h-full flex flex-col shadow-2xl z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-bold text-primary flex items-center gap-2">
              <Users className="w-4 h-4 text-pulse-400" />
              Group Info
            </h3>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-hover transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {/* Group Banner & Details */}
            <div className="flex flex-col items-center text-center space-y-3 pb-4 border-b border-border">
              <div className="w-20 h-20 rounded-full bg-pulse-600/20 border-2 border-pulse-500/40 flex items-center justify-center text-2xl font-bold text-pulse-300">
                {activeConversation.groupName?.charAt(0)?.toUpperCase() || 'G'}
              </div>
              <div>
                <h4 className="text-base font-bold text-primary">
                  {activeConversation.groupName}
                </h4>
                <p className="text-xs text-muted mt-0.5">
                  Group • {participants.length} member{participants.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            {/* Members Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
                  Members ({participants.length})
                </span>
                {isAdmin && (
                  <button
                    onClick={() => setIsAddingMember(!isAddingMember)}
                    className="text-xs text-pulse-400 hover:text-pulse-300 flex items-center gap-1 font-medium transition"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isAddingMember ? 'Cancel' : 'Add Member'}</span>
                  </button>
                )}
              </div>

              {/* Add Member inline form */}
              {isAddingMember && (
                <div className="p-3 bg-input border border-border rounded-xl space-y-2.5 animate-fade-in">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted" />
                    <input
                      type="text"
                      value={searchAddQuery}
                      onChange={(e) => setSearchAddQuery(e.target.value)}
                      placeholder="Search users to add…"
                      className="w-full pl-8 pr-3 py-1.5 bg-input border border-border rounded-lg text-xs text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500/50"
                      autoFocus
                    />
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {eligibleUsers.length === 0 ? (
                      <p className="text-[11px] text-muted py-2 text-center">
                        No eligible users found
                      </p>
                    ) : (
                      eligibleUsers.map((user) => (
                        <div
                          key={user._id}
                          className="flex items-center justify-between p-2 rounded-lg hover:bg-hover transition"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <img
                              src={
                                user.avatar ||
                                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                  user.name
                                )}&background=6366f1&color=fff`
                              }
                              alt={user.name}
                              className="w-6 h-6 rounded-full object-cover"
                            />
                            <span className="text-xs text-primary truncate font-medium">
                              {user.name}
                            </span>
                          </div>
                          <button
                            disabled={isSubmitting}
                            onClick={() => handleAddMember(user._id)}
                            className="btn-primary text-[10px] py-1 px-2.5 rounded-lg"
                          >
                            Add
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Members List */}
              <div className="space-y-1 divide-y divide-white/[0.03]">
                {participants.map((member) => {
                  const mId = (member._id || member).toString();
                  const isMemberAdmin =
                    mId ===
                    (activeConversation.admin?._id || activeConversation.admin)?.toString();
                  const isMe = mId === authUser?._id?.toString();
                  const isMemberOnline = onlineUsers.includes(mId);

                  return (
                    <div
                      key={mId}
                      className="flex items-center justify-between py-2.5 px-2 rounded-lg hover:bg-input transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative flex-shrink-0">
                          <img
                            src={
                              member.avatar ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                member.name || 'Member'
                              )}&background=6366f1&color=fff`
                            }
                            alt={member.name}
                            className="w-8 h-8 rounded-full object-cover border border-border"
                          />
                          {isMemberOnline && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-app" />
                          )}
                        </div>

                        <div className="truncate">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-primary truncate">
                              {isMe ? 'You' : member.name}
                            </span>
                            {isMemberAdmin && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.2 rounded bg-pulse-500/20 text-pulse-300 font-bold border border-pulse-500/30">
                                <ShieldCheck className="w-2.5 h-2.5" />
                                Admin
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-muted truncate">
                            @{member.username || 'user'}
                          </p>
                        </div>
                      </div>

                      {/* Admin remove button */}
                      {isAdmin && !isMe && !isMemberAdmin && (
                        <button
                          disabled={isSubmitting}
                          onClick={() => handleRemoveMember(mId, member.name)}
                          className="p-1.5 text-muted hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition"
                          title={`Remove ${member.name}`}
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Leave Group Button */}
            <div className="pt-4 border-t border-border">
              <button
                disabled={isSubmitting}
                onClick={handleLeaveGroup}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Group</span>
              </button>
            </div>
          </div>
        </motion.aside>
      </div>
    </AnimatePresence>
  );
}
