import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import {Plus, Edit2, Trash2, Layers, X, AlertTriangle } from 'lucide-react';

// Helper: split comma-separated text, trim, and deduplicate (case-insensitive)
const mergeVarieties = (existingList, rawInput) => {
  const fromInput = typeof rawInput === 'string' ? rawInput.split(',') : [];
  const combined = [...existingList, ...fromInput];
  const seen = new Set();
  const result = [];

  for (const item of combined) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  return result;
};

const CategorySetup = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categories, setCategories] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // States for Add Category Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newVarietyInput, setNewVarietyInput] = useState('');
  const [newVarieties, setNewVarieties] = useState([]);
  const [addError, setAddError] = useState('');

  // States for Edit Category Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [editVarietyInput, setEditVarietyInput] = useState('');
  const [editVarieties, setEditVarieties] = useState([]);
  const [editError, setEditError] = useState('');

  // States for Custom Delete Confirmation Modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/admin/categories', {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        setCategories([]);
        return;
      }

      const data = await response.json();
      setCategories(Array.isArray(data) ? data : data.categories || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
      setCategories([]);
    }
  };

  // Client-side filter synced with AdminGlobalSearch (name, description, varieties)
  const filteredCategories = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return categories;

    return categories.filter((cat) => {
      const nameMatch = cat.name?.toLowerCase().includes(keyword);
      const descriptionMatch = cat.description?.toLowerCase().includes(keyword);
      const varietyMatch = Array.isArray(cat.varieties)
        ? cat.varieties.some((v) => v.toLowerCase().includes(keyword))
        : false;
      return nameMatch || descriptionMatch || varietyMatch;
    });
  }, [categories, searchTerm]);

  // Reset and close Add modal
  const closeAddModal = () => {
    setIsAddModalOpen(false);
    setNewCategoryName('');
    setNewVarietyInput('');
    setNewVarieties([]);
    setAddError('');
  };

  // Reset and close Edit modal
  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingCategory(null);
    setEditCategoryName('');
    setEditVarietyInput('');
    setEditVarieties([]);
    setEditError('');
  };

  // Add variety chip(s) in Add modal
  const handleAddNewVarietyChip = () => {
    if (!newVarietyInput.trim()) return;
    setNewVarieties((prev) => mergeVarieties(prev, newVarietyInput));
    setNewVarietyInput('');
  };

  // Add variety chip(s) in Edit modal
  const handleAddEditVarietyChip = () => {
    if (!editVarietyInput.trim()) return;
    setEditVarieties((prev) => mergeVarieties(prev, editVarietyInput));
    setEditVarietyInput('');
  };

  // Handler for adding a new category with its varieties
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    const finalVarieties = mergeVarieties(newVarieties, newVarietyInput);
    setIsSubmitting(true);
    setAddError('');

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/admin/categories', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: newCategoryName.trim(),
          varieties: finalVarieties
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAddError(data.message || 'Failed to add category.');
        return;
      }

      closeAddModal();
      fetchCategories();
    } catch (error) {
      console.error('Error adding category:', error);
      setAddError('Network error while adding category.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handler for opening edit modal with existing varieties
  const openEditModal = (category) => {
    setEditingCategory(category);
    setEditCategoryName(category.name || '');
    setEditVarieties(Array.isArray(category.varieties) ? [...category.varieties] : []);
    setEditVarietyInput('');
    setEditError('');
    setIsEditModalOpen(true);
  };

  // Handler for updating category name & varieties
  const handleUpdateCategory = async (e) => {
    e.preventDefault();
    if (!editCategoryName.trim() || !editingCategory) return;

    const finalVarieties = mergeVarieties(editVarieties, editVarietyInput);
    setIsSubmitting(true);
    setEditError('');

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `http://localhost:5000/api/admin/categories/${editingCategory._id}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: editCategoryName.trim(),
            varieties: finalVarieties
          })
        }
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setEditError(data.message || 'Failed to update category.');
        return;
      }

      closeEditModal();
      fetchCategories();
    } catch (error) {
      console.error('Error updating category:', error);
      setEditError('Network error while updating category.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handler for opening custom delete confirmation modal
  const confirmDelete = (category) => {
    setCategoryToDelete(category);
    setIsDeleteModalOpen(true);
  };

  // Handler for executing deletion
  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `http://localhost:5000/api/admin/categories/${categoryToDelete._id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        setIsDeleteModalOpen(false);
        setCategoryToDelete(null);
        fetchCategories();
      }
    } catch (error) {
      console.error('Error deleting category:', error);
    }
  };

  const query = searchTerm.trim();

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans relative">
      {/* Locked Admin Sidebar */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        <header className="relative z-30 shrink-0 bg-white px-8 py-6 flex justify-between items-start border-b border-gray-100">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">Category setup</h1>
            <p className="text-gray-500 text-sm mt-1">
              Manage produce categories and their varieties.
            </p>
          </div>
          <div className="flex items-center gap-4 mt-2">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
            <AdminNotificationBell />
          </div>
        </header>

        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            {query ? (
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {filteredCategories.length} of {categories.length}{' '}
                {categories.length === 1 ? 'category' : 'categories'} matching search
              </p>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                setAddError('');
                setIsAddModalOpen(true);
              }}
              className="bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
            >
              <Plus size={18} />
              Add category
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-2 shadow-sm">
            <div className="flex flex-col">
              {filteredCategories.length > 0 ? (
                filteredCategories.map((category, index) => {
                  const varietyList = Array.isArray(category.varieties) ? category.varieties : [];

                  return (
                    <div
                      key={category._id || index}
                      className={`flex items-center justify-between gap-4 p-5 ${
                        index !== filteredCategories.length - 1 ? 'border-b border-gray-100' : ''
                      } hover:bg-gray-50/50 transition-colors`}
                    >
                      {/* Category Name + Varieties Badges */}
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-bold text-gray-800 block">
                          {category.name || 'Category Name'}
                        </span>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {varietyList.length > 0 ? (
                            varietyList.map((variety, vIdx) => (
                              <span
                                key={vIdx}
                                className="inline-flex items-center bg-gray-100 text-gray-700 border border-gray-200 px-2.5 py-0.5 rounded-md text-xs font-medium"
                              >
                                {variety}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-400 italic">
                              No varieties added yet
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Listing Count */}
                      <div className="shrink-0">
                        <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full text-xs font-bold border border-emerald-100 shadow-sm">
                          <Layers size={14} className="text-emerald-500" />
                          {category.count || 0} listings
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(category)}
                          className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 border border-gray-200 rounded-lg transition-all cursor-pointer"
                          title="Edit Category & Varieties"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmDelete(category)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 border border-gray-200 rounded-lg transition-all cursor-pointer"
                          title="Delete Category"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center text-gray-500 text-sm">
                  {query
                    ? 'No matching categories or varieties found.'
                    : 'No categories found. Click "Add category" to create one.'}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ADD CATEGORY MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900">Add New Category</h3>
              <button
                type="button"
                onClick={closeAddModal}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddCategory} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Category Name
                </label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Rice"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  autoFocus
                  required
                />
              </div>

              {/* Varieties Input */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Varieties <span className="text-xs font-normal text-gray-400">(press Enter or comma)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newVarietyInput}
                    onChange={(e) => setNewVarietyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleAddNewVarietyChip();
                      }
                    }}
                    placeholder="e.g. Nadu, Samba, Kekulu"
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewVarietyChip}
                    className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-sm font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {newVarieties.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3 max-h-32 overflow-y-auto p-1">
                    {newVarieties.map((variety, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full text-xs font-semibold"
                      >
                        {variety}
                        <button
                          type="button"
                          onClick={() =>
                            setNewVarieties((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-emerald-600 hover:text-red-600 cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {addError && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                  {addError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newCategoryName.trim()}
                  className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
                >
                  {isSubmitting ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CATEGORY MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900">Edit Category</h3>
              <button
                type="button"
                onClick={closeEditModal}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleUpdateCategory} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Category Name
                </label>
                <input
                  type="text"
                  value={editCategoryName}
                  onChange={(e) => setEditCategoryName(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  autoFocus
                  required
                />
              </div>

              {/* Varieties Input */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Varieties <span className="text-xs font-normal text-gray-400">(press Enter or comma)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editVarietyInput}
                    onChange={(e) => setEditVarietyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleAddEditVarietyChip();
                      }
                    }}
                    placeholder="e.g. Nadu, Samba, Kekulu"
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddEditVarietyChip}
                    className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-sm font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {editVarieties.length > 0 ? (
                  <div className="flex flex-wrap gap-2 mt-3 max-h-32 overflow-y-auto p-1">
                    {editVarieties.map((variety, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full text-xs font-semibold"
                      >
                        {variety}
                        <button
                          type="button"
                          onClick={() =>
                            setEditVarieties((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-emerald-600 hover:text-red-600 cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic mt-2">
                    No varieties added for this category yet.
                  </p>
                )}
              </div>

              {editError && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !editCategoryName.trim()}
                  className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
                >
                  {isSubmitting ? 'Updating...' : 'Update Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOM DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1e293b] text-white w-full max-w-[380px] rounded-2xl p-6 shadow-2xl border border-gray-700 text-center">
            <h3 className="text-emerald-400 text-xl font-bold tracking-wide">Delete Category</h3>

            <div className="my-6 flex flex-col items-center justify-center">
              <div className="text-amber-200 mb-2">
                <AlertTriangle size={32} />
              </div>
              <p className="text-gray-200 font-medium text-base">Are You Sure?</p>
              <p className="text-xs text-gray-400 mt-1">
                Do you want to delete{' '}
                <span className="font-semibold text-white">"{categoryToDelete?.name}"</span>?
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={handleDeleteCategory}
                className="bg-[#c5221f] hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors shadow-md flex-1 cursor-pointer"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="bg-gray-700/80 hover:bg-gray-700 text-gray-200 font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors flex-1 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategorySetup;