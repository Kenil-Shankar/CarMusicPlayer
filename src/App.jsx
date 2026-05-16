import React, { useState, useEffect } from "react";
import SearchBar from "./SearchBar.jsx";
import SongList from "./SongList.jsx";
import MusicPlayer from "./MusicPlayer.jsx";
import HistoryTab from "./HistoryTab.jsx";
import PlaylistTab from "./PlaylistTab.jsx";
import Login from "./Login.jsx";
import "./App.css";

import { auth, db } from "./firebase";

import { onAuthStateChanged, signOut } from "firebase/auth";

import {
  doc,
  setDoc,
 getDoc
} from "firebase/firestore";

function App() {

  const [toast, setToast] = useState(null);

  const [user, setUser] = useState(null);

  const [authLoading, setAuthLoading] = useState(true);

  const [firebaseLoaded, setFirebaseLoaded] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const [songs, setSongs] = useState([]);

  const [currentSong, setCurrentSong] = useState(null);

  const [history, setHistory] = useState([]);

  const [playlists, setPlaylists] = useState([]);

  const [selectedPlaylistIndex, setSelectedPlaylistIndex] = useState(0);

  const [showTab, setShowTab] = useState("search");

  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(false);

  const [showClearHistoryConfirm, setShowClearHistoryConfirm] = useState(false);

  const [showPlaylistSelectModal, setShowPlaylistSelectModal] = useState(false);

  const [songToAdd, setSongToAdd] = useState(null);

  const [newPlaylistName, setNewPlaylistName] = useState("");

  const [showCreatePlaylistModal, setShowCreatePlaylistModal] = useState(false);

  const [playAllActive, setPlayAllActive] = useState(false);

  const [showUserMenu, setShowUserMenu] = useState(false);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [playlistToDeleteIndex, setPlaylistToDeleteIndex] = useState(null);
  const [showDeletePlaylistConfirm, setShowDeletePlaylistConfirm] = useState(false);

  const [showClearSearchHistoryConfirm, setShowClearSearchHistoryConfirm] = useState(false);

  const [searchHistory, setSearchHistory] = useState(() => {
    try {
      const h = localStorage.getItem('musicplayer_searchHistory');
      return h ? JSON.parse(h) : [];
    } catch {
      return [];
    }
  });

  const handleLogout = () => {
    setShowUserMenu(false);
    setShowLogoutConfirm(true);
  };

  const confirmLogout = async () => {
    setShowLogoutConfirm(false);
    try {
      await signOut(auth);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePlaylist = (index) => {
    setPlaylistToDeleteIndex(index);
    setShowDeletePlaylistConfirm(true);
    setShowUserMenu(false);
  };

  const confirmDeletePlaylist = () => {
    if (playlistToDeleteIndex === null) {
      setShowDeletePlaylistConfirm(false);
      return;
    }

    setPlaylists((prev) => {
      const next = prev.filter((_, idx) => idx !== playlistToDeleteIndex);
      setSelectedPlaylistIndex((currentIndex) => {
        if (next.length === 0) return 0;
        if (currentIndex === playlistToDeleteIndex) {
          return Math.max(0, Math.min(currentIndex, next.length - 1));
        }
        if (currentIndex > playlistToDeleteIndex) {
          return currentIndex - 1;
        }
        return currentIndex;
      });
      return next;
    });

    setShowDeletePlaylistConfirm(false);
    setPlaylistToDeleteIndex(null);
    showToast("Playlist deleted");
  };

  const cancelDeletePlaylist = () => {
    setShowDeletePlaylistConfirm(false);
    setPlaylistToDeleteIndex(null);
  };

  const confirmClearSearchHistory = () => {
    setSearchHistory([]);
    setShowClearSearchHistoryConfirm(false);
    showToast("Search history cleared");
  };

  // LOGIN + LOAD FIREBASE DATA

  useEffect(() => {

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {

      if (currentUser) {

        setHistory([]);
        setPlaylists([]);
        setSelectedPlaylistIndex(0);

        setUser(currentUser);

        try {

          const historyRef = doc(db, "history", currentUser.uid);

          const playlistRef = doc(db, "playlists", currentUser.uid);

          const historySnap = await getDoc(historyRef);

          const playlistSnap = await getDoc(playlistRef);

          if (historySnap.exists()) {
            setHistory(historySnap.data().songs || []);
          } else {
            setHistory([]);
          }

          if (playlistSnap.exists()) {
            setPlaylists(playlistSnap.data().playlists || []);
          } else {
            setPlaylists([]);
          }

        } catch (err) {

          console.log(err);

          setHistory([]);
          setPlaylists([]);

        }

        setFirebaseLoaded(true);

      } else {

        setFirebaseLoaded(false);

        setUser(null);

        setHistory([]);

        setPlaylists([]);

      }

      setAuthLoading(false);

    });

    return () => unsubscribe();

  }, []);

  // BACKGROUND PLAYBACK OPTIMIZATION
  useEffect(() => {
    // Global flag for forcing resume
    window.musicPlayerForceResume = false;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        window.musicPlayerForceResume = true;
      }
    };

    const handleBlur = () => {
      window.musicPlayerForceResume = true;
    };

    // Prevent default pause behavior on visibility change
    const originalAddEventListener = document.addEventListener;
    document.addEventListener = function(type, listener, options) {
      if (type === 'visibilitychange') {
        const wrappedListener = function(e) {
          listener(e);
          // After visibility change, force resume if needed
          setTimeout(() => {
            window.musicPlayerForceResume = true;
          }, 100);
        };
        return originalAddEventListener.call(this, type, wrappedListener, options);
      }
      return originalAddEventListener.call(this, type, listener, options);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    // Periodic recovery for any paused media
    const recoveryInterval = setInterval(() => {
      // Check for HTML5 videos
      const videos = document.querySelectorAll('video');
      videos.forEach(video => {
        if (video.paused && !video.muted) {
          video.play().catch(() => {});
        }
      });

      // Check for audio elements
      const audios = document.querySelectorAll('audio');
      audios.forEach(audio => {
        if (audio.paused && !audio.muted) {
          audio.play().catch(() => {});
        }
      });

      // Force resume flag
      if (window.musicPlayerForceResume) {
        window.musicPlayerForceResume = false;
      }
    }, 2000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      clearInterval(recoveryInterval);
    };
  }, []);

  // SAVE HISTORY

  useEffect(() => {

    if (!user || !firebaseLoaded) return;

    const saveHistory = async () => {

      try {

        await setDoc(
          doc(db, "history", user.uid),
          {
            songs: history
          }
        );

      } catch (err) {

        console.log(err);

      }

    };

    saveHistory();

  }, [history, user, firebaseLoaded]);

  // SAVE PLAYLISTS

  useEffect(() => {

    if (!user || !firebaseLoaded) return;

    const savePlaylists = async () => {

      try {

        await setDoc(
          doc(db, "playlists", user.uid),
          {
            playlists: playlists
          }
        );

      } catch (err) {

        console.log(err);

      }

    };

    savePlaylists();

  }, [playlists, user, firebaseLoaded]);

  // SAVE SEARCH HISTORY
  useEffect(() => {
    localStorage.setItem('musicplayer_searchHistory', JSON.stringify(searchHistory));
  }, [searchHistory]);

  const getSongListForCurrent = () => {

    if (songs.find((s) => s.id.videoId === currentSong)) return songs;

    if (history.find((s) => s.id.videoId === currentSong)) return history;

    for (let playlist of playlists) {

      if (playlist.songs.find((s) => s.id.videoId === currentSong)) {

        return playlist.songs;

      }

    }

    return [];

  };

  const playNextSong = () => {

    const allSongs = getSongListForCurrent();

    if (!currentSong || allSongs.length === 0) return;

    const idx = allSongs.findIndex(
      (s) => s.id.videoId === currentSong
    );

    if (idx !== -1 && idx < allSongs.length - 1) {

      setCurrentSong(allSongs[idx + 1].id.videoId);

    }

  };

  const playPrevSong = () => {

    const allSongs = getSongListForCurrent();

    if (!currentSong || allSongs.length === 0) return;

    const idx = allSongs.findIndex(
      (s) => s.id.videoId === currentSong
    );

    if (idx > 0) {

      setCurrentSong(allSongs[idx - 1].id.videoId);

    }

  };

  const handleSelectSong = (song) => {

    setCurrentSong(song.id.videoId);

    setHistory((prev) => {

      const exists = prev.find(
        (s) => s.id.videoId === song.id.videoId
      );

      if (exists) {

        return [
          song,
          ...prev.filter(
            (s) => s.id.videoId !== song.id.videoId
          )
        ];

      }

      return [song, ...prev];

    });

  };

  const handleAddToPlaylist = (song) => {

    setSongToAdd(song);

    setShowPlaylistSelectModal(true);

  };

  // ADD SONG TO PLAYLIST

  const addSongToPlaylist = (playlistIndex) => {

    if (!songToAdd) return;

    setPlaylists((prev) => {

      const updated = prev.map((playlist, index) => {

        if (index !== playlistIndex) return playlist;

        const alreadyExists = playlist.songs.find(
          (s) => s.id.videoId === songToAdd.id.videoId
        );

        if (alreadyExists) {

          showToast("Already in this playlist");

          return playlist;

        }

        return {
          ...playlist,
          songs: [...playlist.songs, songToAdd]
        };

      });

      return updated;

    });

    showToast(`Added to playlist ✅`);

    setShowPlaylistSelectModal(false);

    setSongToAdd(null);

  };

  // REMOVE SONG FROM PLAYLIST

  const handleRemoveFromPlaylist = (videoId) => {

    setPlaylists((prev) => {

      return prev.map((playlist, index) => {

        if (index !== selectedPlaylistIndex) return playlist;

        return {
          ...playlist,
          songs: playlist.songs.filter(
            (s) => s.id.videoId !== videoId
          )
        };

      });

    });

  };

  // CREATE PLAYLIST

  const createPlaylist = () => {

    if (!newPlaylistName.trim()) {

      showToast("Playlist name cannot be empty");

      return;

    }

    setPlaylists((prev) => [

      ...prev,

      {
        name: newPlaylistName,
        songs: []
      }

    ]);

    setNewPlaylistName("");

    setShowCreatePlaylistModal(false);

    showToast(`Created playlist "${newPlaylistName}" ✅`);

  };

  const handleClearHistory = () => {

    setShowClearHistoryConfirm(true);

  };

  const confirmClearHistory = () => {

    setHistory([]);

    setShowClearHistoryConfirm(false);

  };

  const cancelClearHistory = () => {

    setShowClearHistoryConfirm(false);

  };

  const handlePlayAll = () => {

    const currentPlaylist = playlists[selectedPlaylistIndex];

    if (
      currentPlaylist &&
      currentPlaylist.songs.length > 0
    ) {

      setSongs(currentPlaylist.songs);

      setCurrentSong(
        currentPlaylist.songs[0].id.videoId
      );

      setPlayAllActive(true);

    }

  };

  const handleSongEnd = () => {

    if (!playAllActive) return;

    const currentPlaylist = playlists[selectedPlaylistIndex];

    if (!currentPlaylist) return;

    const idx = currentPlaylist.songs.findIndex(
      (s) => s.id.videoId === currentSong
    );

    if (
      idx !== -1 &&
      idx < currentPlaylist.songs.length - 1
    ) {

      setCurrentSong(
        currentPlaylist.songs[idx + 1].id.videoId
      );

    } else {

      setPlayAllActive(false);

    }

  };

  const handleSearch = async (query) => {
    setSearchQuery(query);
    
    // Add to search history (remove if exists, then add to front - keep only 10 recent)
    setSearchHistory(prev => {
      const filtered = prev.filter(q => q !== query);
      return [query, ...filtered].slice(0, 10);
    });

    setLoading(true);

    try {

      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${query}&key=AIzaSyBS4u8y55JyE0Byapqw58QdHxvVCuQ53Do&type=video&videoCategoryId=10&maxResults=10`
      );

      const data = await res.json();

      setSongs(data.items);

    } catch (e) {

      setSongs([]);

    } finally {

      setLoading(false);

    }

  };

  const handleDeleteSearchHistory = (query) => {
    setSearchHistory(prev => prev.filter(q => q !== query));
  };

  const handleClearSearchHistory = () => {
    setSearchHistory([]);
  };

  const handleMoreSongs = async () => {

    if (!searchQuery) return;

    setLoading(true);

    try {

      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(searchQuery)}&key=AIzaSyBS4u8y55JyE0Byapqw58QdHxvVCuQ53Do&type=video&videoCategoryId=10&maxResults=20`
      );

      const data = await res.json();

      setSongs(data.items);

      showToast("Loaded more songs");

    } catch (e) {

      setSongs([]);

    } finally {

      setLoading(false);

    }

  };

  if (authLoading) {

    return <div className="loading-screen">Loading...</div>;

  }

  if (!user) {

    return <Login onAuth={setUser} />;

  }

  return (

    <div className="main-wrapper">

      {toast && (
        <div className="toast-notification">
          {toast}
        </div>
      )}

      {/* HEADER */}

      <div className="top-header">
        <div className="header-left" />

        <h1 className="title">Kenil Music Player</h1>

        <div className="header-right">
          <button
            className="user-icon-btn"
            type="button"
            onClick={() => setShowUserMenu((prev) => !prev)}
            aria-label="Open user menu"
          >
            <img
              className="user-icon-img"
              src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%235b5df3'/%3E%3Cstop offset='100%25' stop-color='%234bc7ff'/%3E%3C/linearGradient%3E%3C/defs%3E%3Ccircle cx='32' cy='32' r='30' fill='none' stroke='url(%23g)' stroke-width='4'/%3E%3Cpath d='M32 20a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 22c-10 0-16 6-16 10v2h32v-2c0-4-6-10-16-10z' fill='none' stroke='url(%23g)' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"
              alt="User avatar"
            />
          </button>

          {showUserMenu && (
            <div className="user-dropdown">
              <div className="user-dropdown-item">
                Signed in as
                <strong>{user.email}</strong>
              </div>
              <button
                className="logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TABS */}

      <div className="tab-bar">

        <button
          className={showTab === "search" ? "active" : ""}
          onClick={() => setShowTab("search")}
        >
          Search
        </button>

        <button
          className={showTab === "history" ? "active" : ""}
          onClick={() => setShowTab("history")}
        >
          History
        </button>

        <button
          className={showTab === "playlist" ? "active" : ""}
          onClick={() => setShowTab("playlist")}
        >
          Playlist
        </button>

      </div>

      {/* SEARCH TAB */}

      {showTab === "search" && (

        <>

          <SearchBar 
            onSearch={handleSearch} 
            searchHistory={searchHistory}
            onDeleteHistory={handleDeleteSearchHistory}
            onClearHistory={handleClearSearchHistory}
            onShowClearConfirm={() => setShowClearSearchHistoryConfirm(true)}
          />

          {loading ? (

            <div className="loading-screen">
              Loading songs...
            </div>

          ) : (

            <>

              <SongList
                songs={songs}
                onSelectSong={handleSelectSong}
                onAddToPlaylist={handleAddToPlaylist}
              />

              {searchQuery && (

                <div className="more-songs-wrap">

                  <p className="search-note">
                    Want more songs?
                  </p>

                  <button
                    className="more-songs-btn"
                    onClick={handleMoreSongs}
                  >
                    More Songs
                  </button>

                </div>

              )}

            </>

          )}

        </>

      )}

      {/* HISTORY */}

      {showTab === "history" && (

        <HistoryTab
          history={history}
          currentSong={currentSong}
          onSelectSong={(videoId) =>
            setCurrentSong(videoId)
          }
          onClearHistory={handleClearHistory}
          onRemoveSong={(videoId) =>
            setHistory((prev) =>
              prev.filter(
                (s) => s.id.videoId !== videoId
              )
            )
          }
        />

      )}

      {/* PLAYLIST */}

      {showTab === "playlist" && (

        <PlaylistTab
          playlists={playlists}
          selectedPlaylistIndex={selectedPlaylistIndex}
          onSelectPlaylist={setSelectedPlaylistIndex}
          currentSong={currentSong}
          onSelectSong={(videoId) =>
            setCurrentSong(videoId)
          }
          onRemoveSong={handleRemoveFromPlaylist}
          onCreatePlaylist={() =>
            setShowCreatePlaylistModal(true)
          }
          onPlayAll={handlePlayAll}
          onDeletePlaylist={handleDeletePlaylist}
        />

      )}

      {/* CREATE PLAYLIST MODAL */}

      {showCreatePlaylistModal && (

        <div className="confirm-modal-backdrop">

          <div className="confirm-modal">

            <h3>Create New Playlist</h3>

            <input
              type="text"
              placeholder="Enter playlist name..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              className="playlist-name-input"
            />

            <div className="confirm-modal-actions">

              <button
                className="cancel-btn"
                onClick={() => {
                  setShowCreatePlaylistModal(false);
                  setNewPlaylistName("");
                }}
              >
                Cancel
              </button>

              <button
                className="confirm-btn"
                onClick={createPlaylist}
              >
                Create
              </button>

            </div>

          </div>

        </div>

      )}

      {/* ADD TO PLAYLIST MODAL */}

      {showPlaylistSelectModal && songToAdd && (

        <div className="confirm-modal-backdrop">

          <div className="confirm-modal">

            <h3>Add to Playlist</h3>

            <p className="select-playlist-note">
              Select playlist
            </p>

            <div className="playlist-select-list">

              {playlists.length === 0 ? (

                <p className="empty-note">
                  No playlists available
                </p>

              ) : (

                playlists.map((playlist, idx) => (

                  <button
                    key={idx}
                    className="playlist-select-item"
                    onClick={() => addSongToPlaylist(idx)}
                  >
                    {playlist.name}
                  </button>

                ))

              )}

            </div>

            <div className="confirm-modal-actions">

              <button
                className="cancel-btn"
                onClick={() => {
                  setShowPlaylistSelectModal(false);
                  setSongToAdd(null);
                }}
              >
                Cancel
              </button>

            </div>

          </div>

        </div>

      )}

      {/* CLEAR HISTORY MODAL */}

      {showClearHistoryConfirm && (

        <div className="confirm-modal-backdrop">

          <div className="confirm-modal">

            <h3>Clear History?</h3>

            <p>
              This will remove all recently played songs.
            </p>

            <div className="confirm-modal-actions">

              <button
                className="cancel-btn"
                onClick={cancelClearHistory}
              >
                Cancel
              </button>

              <button
                className="confirm-btn"
                onClick={confirmClearHistory}
              >
                Clear
              </button>

            </div>

          </div>

        </div>

      )}

      {/* LOGOUT CONFIRMATION MODAL */}

      {showLogoutConfirm && (
        <div className="confirm-modal-backdrop">
          <div className="confirm-modal">
            <h3>Confirm Logout</h3>
            <p>
              Are you sure you want to logout from
              <strong> {user.email}</strong>?
            </p>
            <div className="confirm-modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="confirm-btn"
                onClick={confirmLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeletePlaylistConfirm && (
        <div className="confirm-modal-backdrop">
          <div className="confirm-modal">
            <h3>Delete Playlist?</h3>
            <p>
              Are you sure you want to permanently delete
              <strong> {playlists[playlistToDeleteIndex]?.name || 'this playlist'}</strong>?
            </p>
            <div className="confirm-modal-actions">
              <button
                className="cancel-btn"
                onClick={cancelDeletePlaylist}
              >
                Cancel
              </button>
              <button
                className="confirm-btn"
                onClick={confirmDeletePlaylist}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearSearchHistoryConfirm && (
        <div className="confirm-modal-backdrop">
          <div className="confirm-modal">
            <h3>Clear Search History?</h3>
            <p>
              Are you sure you want to delete all search history? This action cannot be undone.
            </p>
            <div className="confirm-modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowClearSearchHistoryConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="confirm-btn"
                onClick={confirmClearSearchHistory}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MUSIC PLAYER */}

      {currentSong && (

        <MusicPlayer

          videoId={currentSong}

          songTitle={

            (() => {

              const allSongs = [

                ...songs,

                ...history,

                ...playlists.flatMap(
                  (playlist) => playlist.songs
                )

              ];

              const current = allSongs.find(
                (song) =>
                  song.id.videoId === currentSong
              );

              return current
                ? current.snippet.title
                : "Unknown Song";

            })()

          }

          onNext={playNextSong}

          onPrev={playPrevSong}

          onEnd={handleSongEnd}

        />

      )}

    </div>

  );

}

export default App;