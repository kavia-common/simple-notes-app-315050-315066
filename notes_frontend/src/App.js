import React, { useEffect, useMemo, useState } from 'react';
import './App.css';

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:3001';

/**
 * @typedef {Object} Note
 * @property {number} id
 * @property {string} title
 * @property {string} content
 * @property {string} created_at
 * @property {string} updated_at
 */

function formatTimestamp(ts) {
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleString();
  } catch {
    return ts;
  }
}

// PUBLIC_INTERFACE
function App() {
  /** @type {[Note[], Function]} */
  const [notes, setNotes] = useState([]);

  const [selectedId, setSelectedId] = useState(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const [isEditing, setIsEditing] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedNote = useMemo(() => {
    if (selectedId == null) return null;
    return notes.find(n => n.id === selectedId) || null;
  }, [notes, selectedId]);

  const loadNotes = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/notes`);
      if (!res.ok) throw new Error(`Failed to load notes (${res.status})`);
      const data = await res.json();
      setNotes(data);
      if (data.length > 0 && selectedId == null) setSelectedId(data[0].id);
      if (data.length === 0) setSelectedId(null);
    } catch (e) {
      setError(e?.message || 'Failed to load notes');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetComposer = () => {
    setIsEditing(false);
    setSelectedId(null);
    setTitle('');
    setContent('');
  };

  const startNew = () => {
    setError('');
    resetComposer();
  };

  const startEdit = note => {
    setError('');
    setIsEditing(true);
    setSelectedId(note.id);
    setTitle(note.title);
    setContent(note.content);
  };

  const cancelEdit = () => {
    setError('');
    setIsEditing(false);
    if (selectedNote) {
      setTitle(selectedNote.title);
      setContent(selectedNote.content);
    } else {
      setTitle('');
      setContent('');
      setSelectedId(null);
    }
  };

  const save = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Title is required.');
      return;
    }
    if (!content.trim()) {
      setError('Content is required.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      if (isEditing && selectedId != null) {
        const res = await fetch(`${API_BASE}/notes/${selectedId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: trimmedTitle, content })
        });
        if (!res.ok) throw new Error(`Failed to update note (${res.status})`);
        const updated = await res.json();
        setNotes(prev => prev.map(n => (n.id === updated.id ? updated : n)));
        setIsEditing(false);
        setSelectedId(updated.id);
      } else {
        const res = await fetch(`${API_BASE}/notes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: trimmedTitle, content })
        });
        if (!res.ok) throw new Error(`Failed to create note (${res.status})`);
        const created = await res.json();
        setNotes(prev => [created, ...prev]);
        setSelectedId(created.id);
        setIsEditing(false);
      }
    } catch (e) {
      setError(e?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const remove = async note => {
    // eslint-disable-next-line no-alert
    const ok = window.confirm(`Delete "${note.title}"? This cannot be undone.`);
    if (!ok) return;

    setSaving(true);
    setError('');

    try {
      const res = await fetch(`${API_BASE}/notes/${note.id}`, { method: 'DELETE' });
      if (!(res.status === 204 || res.ok)) throw new Error(`Failed to delete note (${res.status})`);

      setNotes(prev => prev.filter(n => n.id !== note.id));

      if (selectedId === note.id) {
        // Select next note if exists
        const remaining = notes.filter(n => n.id !== note.id);
        setSelectedId(remaining.length ? remaining[0].id : null);
        setTitle(remaining.length ? remaining[0].title : '');
        setContent(remaining.length ? remaining[0].content : '');
        setIsEditing(false);
      }
    } catch (e) {
      setError(e?.message || 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  // Keep editor fields in sync when selecting a note (only when not actively editing)
  useEffect(() => {
    if (isEditing) return;
    if (!selectedNote) {
      setTitle('');
      setContent('');
      return;
    }
    setTitle(selectedNote.title);
    setContent(selectedNote.content);
  }, [selectedNote, isEditing]);

  return (
    <div className="appShell">
      <header className="topbar">
        <div className="brand">
          <div className="brandMark" aria-hidden="true">N</div>
          <div>
            <div className="brandTitle">Notes</div>
            <div className="brandSubtitle">Simple, fast note taking</div>
          </div>
        </div>

        <div className="topbarActions">
          <button className="btn" onClick={loadNotes} disabled={isLoading || saving}>
            Refresh
          </button>
          <button className="btnPrimary" onClick={startNew} disabled={saving}>
            New note
          </button>
        </div>
      </header>

      <main className="mainGrid">
        <aside className="sidebar" aria-label="Notes list">
          <div className="sidebarHeader">
            <div className="sidebarTitle">Your notes</div>
            <div className="sidebarMeta">{isLoading ? 'Loading…' : `${notes.length} total`}</div>
          </div>

          {error ? (
            <div className="alert" role="alert">
              {error}
            </div>
          ) : null}

          <div className="noteList" role="list">
            {notes.length === 0 && !isLoading ? (
              <div className="emptyState">
                <div className="emptyTitle">No notes yet</div>
                <div className="emptyText">Create your first note to get started.</div>
              </div>
            ) : null}

            {notes.map(note => {
              const active = note.id === selectedId;
              return (
                <button
                  key={note.id}
                  type="button"
                  className={`noteListItem ${active ? 'active' : ''}`}
                  onClick={() => {
                    setError('');
                    setSelectedId(note.id);
                    setIsEditing(false);
                  }}
                  role="listitem"
                >
                  <div className="noteItemTitle">{note.title}</div>
                  <div className="noteItemMeta">Updated {formatTimestamp(note.updated_at)}</div>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="editor" aria-label="Note editor">
          <div className="editorHeader">
            <div className="editorTitle">{isEditing ? 'Edit note' : selectedNote ? 'View note' : 'New note'}</div>
            <div className="editorActions">
              {selectedNote && !isEditing ? (
                <>
                  <button className="btn" onClick={() => startEdit(selectedNote)} disabled={saving}>
                    Edit
                  </button>
                  <button className="btnDanger" onClick={() => remove(selectedNote)} disabled={saving}>
                    Delete
                  </button>
                </>
              ) : null}

              {isEditing ? (
                <button className="btn" onClick={cancelEdit} disabled={saving}>
                  Cancel
                </button>
              ) : null}

              <button className="btnPrimary" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save note'}
              </button>
            </div>
          </div>

          <div className="form">
            <label className="field">
              <div className="label">Title</div>
              <input
                className="input"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Grocery list"
              />
            </label>

            <label className="field">
              <div className="label">Content</div>
              <textarea
                className="textarea"
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder="Write your note here…"
                rows={12}
              />
            </label>

            {selectedNote && !isEditing ? (
              <div className="noteMeta">
                <div>Created: {formatTimestamp(selectedNote.created_at)}</div>
                <div>Updated: {formatTimestamp(selectedNote.updated_at)}</div>
              </div>
            ) : null}
          </div>

          <div className="editorFooter">
            <div className="hint">
              API: <code>{API_BASE}</code>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
