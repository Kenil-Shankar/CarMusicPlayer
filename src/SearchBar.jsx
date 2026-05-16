import React, { useState } from "react";
import './SearchBar.css';

function SearchBar({ onSearch, searchHistory = [], onDeleteHistory, onClearHistory, onShowClearConfirm }) {
  const [query, setQuery] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query);
      setShowHistory(false);
    }
  };

  const handleHistoryClick = (historyQuery) => {
    setQuery(historyQuery);
    setShowHistory(false);
    // Use setTimeout to ensure query is set before search
    setTimeout(() => {
      onSearch(historyQuery);
    }, 0);
  };

  const handleDeleteItem = (e, historyQuery) => {
    e.stopPropagation();
    onDeleteHistory(historyQuery);
  };

  const handleClearClick = (e) => {
    e.preventDefault();
    onShowClearConfirm();
  };

  return (
    <div className="search-bar-wrapper">
      <form onSubmit={handleSubmit} className="search-bar">
        <input
          type="text"
          placeholder="Search for a song..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setShowHistory(true)}
          onBlur={() => setTimeout(() => setShowHistory(false), 250)}
        />
        <button type="submit">Search</button>
      </form>

      {showHistory && searchHistory.length > 0 && (
        <div className="search-history-dropdown">
          {searchHistory.map((item, index) => (
            <div key={index} className="history-item">
              <div 
                className="history-text"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleHistoryClick(item);
                }}
              >
                <span className="history-icon">🕐</span>
                <span className="history-query">{item}</span>
              </div>
              <button
                className="history-delete-btn"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDeleteItem(e, item);
                }}
                title="Delete"
              >
                ✕
              </button>
            </div>
          ))}
          {searchHistory.length > 0 && (
            <div className="history-clear">
              <button 
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleClearClick(e);
                }}
                className="clear-all-btn"
              >
                Clear all history
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchBar;
