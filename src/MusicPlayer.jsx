import React, { useRef, useState, useEffect } from "react";
import YouTube from "react-youtube";
import "./MusicPlayer.css";

function MusicPlayer({ videoId, songTitle, onNext, onPrev, onEnd }) {
  const [volume, setVolume] = useState(100);
  // Set volume on player when it changes
  useEffect(() => {
    if (playerRef.current && typeof playerRef.current.setVolume === 'function') {
      playerRef.current.setVolume(volume);
    }
  }, [volume]);
  const handleVolumeChange = (e) => {
    const v = parseInt(e.target.value, 10);
    setVolume(v);
    if (playerRef.current && typeof playerRef.current.setVolume === 'function') {
      playerRef.current.setVolume(v);
    }
  };
  const playerRef = useRef(null);
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seeking, setSeeking] = useState(false);
  const [fadeState, setFadeState] = useState('in');
  const [isResuming, setIsResuming] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  const opts = {
    height: "0",
    width: "0",
    playerVars: {
      autoplay: 1,
      playsinline: 1,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      modestbranding: 1,
      rel: 0,
      suggestedQuality: 'small', // Lower quality for better performance on low RAM devices
    },
  };

  const onReady = (event) => {
    playerRef.current = event.target;
    event.target.playVideo();
    setPlaying(true);
    // Use interval to check for duration until it's available
    let durationInterval = setInterval(() => {
      const dur = event.target.getDuration();
      if (dur && dur > 0) {
        setDuration(dur);
        clearInterval(durationInterval);
      }
    }, 100);

    // Setup Media Session API for background playback support
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: songTitle || 'Music Player',
        artist: 'YouTube',
        album: 'Music Player',
      });
      navigator.mediaSession.setActionHandler('play', () => {
        if (playerRef.current) playerRef.current.playVideo();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (playerRef.current) playerRef.current.pauseVideo();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (onNext) onNext();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        if (onPrev) onPrev();
      });
    }
  };

  const onStateChange = (event) => {
    if (event.data === 1) {
      setPlaying(true);
      setIsResuming(false);
      setUserPaused(false);
    }
    if (event.data === 2) {
      // Prevent pause if due to visibility change or background, and not user paused
      if (!userPaused && (document.hidden || window.musicPlayerForceResume)) {
        if (!isResuming) {
          setIsResuming(true);
          setTimeout(() => {
            if (playerRef.current) {
              playerRef.current.playVideo();
            }
            setTimeout(() => setIsResuming(false), 1000);
          }, 100);
        }
        return;
      }
      setPlaying(false);
    }
    // 0 = ended
    if (event.data === 0 && typeof onEnd === 'function') {
      onEnd();
    }
  };

  useEffect(() => {
    let interval = null;
    if (playerRef.current && playing && !seeking) {
      interval = setInterval(() => {
        const current = playerRef.current.getCurrentTime();
        const dur = playerRef.current.getDuration();
        setCurrentTime(current);
        if (dur && dur > 0 && dur !== duration) setDuration(dur);
      }, 500);
    }
    return () => clearInterval(interval);
  }, [playing, seeking, duration]);

  // Background playback recovery
  useEffect(() => {
    const recoveryInterval = setInterval(() => {
      if (playerRef.current && !userPaused) {
        const state = playerRef.current.getPlayerState();
        // If paused and should be playing (due to background or visibility)
        if (state === 2 && (document.hidden || window.musicPlayerForceResume)) {
          playerRef.current.playVideo();
        }
      }
    }, 2000);

    return () => clearInterval(recoveryInterval);
  }, [userPaused]);

  // Force resume when global flag is set
  useEffect(() => {
    const checkForceResume = () => {
      if (window.musicPlayerForceResume && playerRef.current && !userPaused) {
        const state = playerRef.current.getPlayerState();
        if (state === 2) {
          playerRef.current.playVideo();
        }
        window.musicPlayerForceResume = false;
      }
    };

    const interval = setInterval(checkForceResume, 500);
    return () => clearInterval(interval);
  }, [userPaused]);

  useEffect(() => {
    setFadeState('out');
    const timeout = setTimeout(() => {
      setCurrentTime(0);
      setDuration(0);
      setPlaying(true);
      setFadeState('in');
    }, 200);
    return () => clearTimeout(timeout);
  }, [videoId]);

  // Update Media Session metadata when song changes
  useEffect(() => {
    if ('mediaSession' in navigator && songTitle) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: songTitle,
        artist: 'YouTube',
        album: 'Music Player',
      });
    }
  }, [songTitle]);

  const handlePlayPause = () => {
    if (!playerRef.current) return;
    if (playing) {
      playerRef.current.pauseVideo();
      setUserPaused(true);
    } else {
      playerRef.current.playVideo();
      setUserPaused(false);
    }
  };

  const handleSeek = (e) => {
    setSeeking(true);
    setCurrentTime(parseFloat(e.target.value));
  };

  const handleSeekMouseUp = (e) => {
    const value = parseFloat(e.target.value);
    if (playerRef.current) {
      playerRef.current.seekTo(value, true);
      setCurrentTime(value);
    }
    setSeeking(false);
  };

  const formatTime = (sec) => {
    if (!sec) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className={`music-player fade-${fadeState}`}>
      <YouTube videoId={videoId} opts={opts} onReady={onReady} onStateChange={onStateChange} />

      <div className="music-player-controls">
        <div className="top-controls">
          <button onClick={onPrev} aria-label="Previous" className="control-button">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path d="M15 18L9 11L15 4" stroke="#1db954" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button onClick={handlePlayPause} aria-label={playing ? "Pause" : "Play"} className="play-pause-btn">
            {playing ? (
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <rect x="8" y="6" width="6" height="20" rx="2" fill="#fff" />
                <rect x="18" y="6" width="6" height="20" rx="2" fill="#fff" />
              </svg>
            ) : (
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <path d="M8 6V26L26 16L8 6Z" fill="#fff" />
              </svg>
            )}
          </button>

          <button onClick={onNext} aria-label="Next" className="control-button">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path d="M7 18L13 11L7 4" stroke="#1db954" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {songTitle && (
          <div className="song-title-below" title={songTitle}>
            🎵 {songTitle}
          </div>
        )}

        <div className="bottom-controls">
          <span className="time-label">{formatTime(currentTime)}</span>
          <div className="seek-bar-container">
            <input
              type="range"
              min={0}
              max={duration || 0}
              value={currentTime}
              onChange={handleSeek}
              onMouseUp={handleSeekMouseUp}
              onTouchEnd={handleSeekMouseUp}
              className="seek-bar"
            />
          </div>
          <span className="time-label">{formatTime(duration)}</span>
          <div className="volume-container">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" style={{marginRight: 4}}>
              <path d="M3 9V13H7L11 17V5L7 9H3Z" fill="#fff"/>
            </svg>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={handleVolumeChange}
              className="volume-bar"
              aria-label="Volume"
              style={{verticalAlign: 'middle'}}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default MusicPlayer;
