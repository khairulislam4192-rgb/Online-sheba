import React, { useState } from 'react';
import { X, Plus, Trash2, AlertCircle, Edit2, Check } from 'lucide-react';
import { Category } from '../types';

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  onAddCategory: (name: string) => Promise<void>;
  onUpdateCategory: (id: string, newName: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  isLoading: boolean;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  onClose,
  categories,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [newCatName, setNewCatName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;

    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setError('A category with this name already exists.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onAddCategory(trimmed);
      setNewCatName('');
    } catch (err: any) {
      setError(err.message || 'Failed to add category');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditValue(cat.name);
    setError(null);
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editValue.trim();
    if (!trimmed) return;
    setError(null);
    try {
      await onUpdateCategory(id, trimmed);
      setEditingId(null);
      setEditValue('');
    } catch (err: any) {
      setError(err.message || 'Failed to rename category.');
    }
  };

  const executeDelete = async (id: string) => {
    if (categories.length <= 1) {
      setError('At least one category must remain.');
      setConfirmDeleteId(null);
      return;
    }

    setDeletingId(id);
    setError(null);
    try {
      await onDeleteCategory(id);
      setConfirmDeleteId(null);
    } catch (err: any) {
      setError(err.message || 'Failed to delete category');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0B1210]/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111A17] rounded-xl max-w-md w-full border border-[#E2E5DE] dark:border-[#1F2D28] overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-[#ECEFE9] dark:border-[#1B2823] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#14201C] dark:text-[#EDF4F0]">
              Service Categories
            </h3>
            <p className="text-xs text-[#6A7B73] dark:text-[#7A9086]">
              Add, rename, or remove services
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6A7B73] hover:text-[#14201C] dark:hover:text-[#EDF4F0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 border-b border-[#ECEFE9] dark:border-[#1B2823] bg-[#F8F9F7] dark:bg-[#0E1614]">
          <form onSubmit={handleAdd} className="space-y-2">
            <label className="block text-xs font-semibold text-[#3C4D46] dark:text-[#A9BCB3]">
              New Category
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => {
                  setNewCatName(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Passport Online, Color Print..."
                className="flex-1 px-3 py-2 bg-white dark:bg-[#0B1210] border border-[#E2E5DE] dark:border-[#1F2D28] rounded-lg text-xs text-[#14201C] dark:text-[#EDF4F0] focus:outline-none focus:border-[#0F3D34] dark:focus:border-[#2DD4BF]"
              />
              <button
                type="submit"
                disabled={isSubmitting || !newCatName.trim()}
                className="px-4 py-2 bg-[#0F3D34] hover:bg-[#155E4E] text-[#F4F5F2] dark:bg-[#14B8A6] dark:text-[#081210] rounded-lg text-xs font-bold flex items-center gap-1 disabled:opacity-45"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>

            {error && (
              <div className="text-xs text-[#C0392B] dark:text-[#F87171] font-medium flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{error}</span>
              </div>
            )}
          </form>
        </div>

        <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#ECEFE9] dark:divide-[#1B2823]">
          <div className="text-xs font-semibold text-[#6A7B73] dark:text-[#7A9086] pb-2">
            Active ({categories.length})
          </div>

          {categories.map((cat, idx) => {
            const isEditing = editingId === cat.id;

            return (
              <div
                key={cat.id}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <span className="text-[#7A8A82] font-mono tabular-nums text-xs w-5">
                    {idx + 1}.
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(cat.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="flex-1 px-2.5 py-1 bg-[#F4F5F2] dark:bg-[#0B1210] border border-[#0F3D34] dark:border-[#2DD4BF] rounded-md text-xs font-semibold focus:outline-none"
                    />
                  ) : (
                    <span className="text-xs font-semibold text-[#14201C] dark:text-[#EDF4F0] truncate">
                      {cat.name}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {isEditing ? (
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(cat.id)}
                      className="p-1.5 rounded-lg text-[#0E7A5F] dark:text-[#34D399]"
                      title="Save"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(cat)}
                      className="p-1.5 rounded-lg text-[#7A8A82] hover:text-[#0F3D34] dark:hover:text-[#2DD4BF]"
                      title="Rename"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {confirmDeleteId === cat.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => executeDelete(cat.id)}
                        disabled={deletingId === cat.id}
                        className="px-2 py-1 rounded bg-[#C0392B] text-white text-[11px] font-semibold"
                      >
                        {deletingId === cat.id ? '...' : 'Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="p-1 text-[#6A7B73]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cat.id)}
                      disabled={deletingId === cat.id}
                      title="Delete"
                      className="p-1.5 rounded-lg text-[#7A8A82] hover:text-[#C0392B] dark:hover:text-[#F87171]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-[#ECEFE9] dark:border-[#1B2823] bg-[#F8F9F7] dark:bg-[#0E1614] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#E2E5DE] dark:border-[#1F2D28] bg-white dark:bg-[#111A17] text-xs font-semibold text-[#14201C] dark:text-[#EDF4F0]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
