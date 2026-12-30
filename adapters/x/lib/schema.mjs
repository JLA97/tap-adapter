export const common = {
  "tweetId": {
    "type": "string",
    "description": "Exact post ID",
    "format": "id",
    "nullable": false
  },
  "url": {
    "type": "string",
    "description": "Canonical post link",
    "format": "url",
    "nullable": false
  },
  "authorName": {
    "type": "string",
    "description": "Display name when visible",
    "nullable": true
  },
  "authorHandle": {
    "type": "string",
    "description": "Account without @ when visible",
    "nullable": true
  },
  "text": {
    "type": "string",
    "description": "Rendered post or article body; null for media only",
    "nullable": true
  },
  "authorUrl": {
    "type": "string",
    "description": "Author profile if known",
    "format": "url",
    "nullable": true
  },
  "title": {
    "type": "string",
    "description": "Article title when present",
    "nullable": true
  },
  "publishedAt": {
    "type": "string",
    "description": "Time with timezone if available to minute or better",
    "format": "date-time",
    "nullable": true
  },
  "publishedAtText": {
    "type": "string",
    "description": "Time as rendered, if present",
    "nullable": true
  },
  "language": {
    "type": "string",
    "description": "Rendered text language if marked",
    "nullable": true
  },
  "isTranslated": {
    "type": "boolean",
    "description": "Translation shown if known",
    "nullable": true
  },
  "isTruncated": {
    "type": "boolean",
    "description": "Show more remains visible, if detectable",
    "nullable": true
  },
  "isArticle": {
    "type": "boolean",
    "description": "Own X Article identified from page",
    "nullable": true
  },
  "isReply": {
    "type": "boolean",
    "description": "Reply marker if detectable",
    "nullable": true
  },
  "isRepost": {
    "type": "boolean",
    "description": "Repost marker if detectable",
    "nullable": true
  },
  "isQuote": {
    "type": "boolean",
    "description": "Embedded quote present",
    "nullable": true
  },
  "isAd": {
    "type": "boolean",
    "description": "Ad marker if detectable",
    "nullable": true
  },
  "likeCount": {
    "type": "integer",
    "description": "Exact likes if available",
    "unit": "likes",
    "nullable": true
  },
  "replyCount": {
    "type": "integer",
    "description": "Exact replies if available",
    "unit": "replies",
    "nullable": true
  },
  "repostCount": {
    "type": "integer",
    "description": "Exact reposts if available",
    "unit": "reposts",
    "nullable": true
  },
  "bookmarkCount": {
    "type": "integer",
    "description": "Exact bookmarks if available",
    "unit": "bookmarks",
    "nullable": true
  },
  "viewCount": {
    "type": "integer",
    "description": "Exact views if available",
    "unit": "views",
    "nullable": true
  },
  "metricsText": {
    "type": "string",
    "description": "Raw engagement label if present",
    "nullable": true
  },
  "articleUrl": {
    "type": "string",
    "description": "X Article URL when identified",
    "format": "url",
    "nullable": true
  },
  "quotedTweet": {
    "type": "object",
    "description": "First visible quote if present",
    "nullable": true,
    "properties": {
      "tweetId": {
        "type": "string",
        "description": "Quoted ID if available",
        "format": "id",
        "nullable": true
      },
      "url": {
        "type": "string",
        "description": "Quoted link if available",
        "format": "url",
        "nullable": true
      },
      "authorName": {
        "type": "string",
        "description": "Display name when visible",
        "nullable": true
      },
      "authorHandle": {
        "type": "string",
        "description": "Account without @ when visible",
        "nullable": true
      },
      "text": {
        "type": "string",
        "description": "Rendered post or article body; null for media only",
        "nullable": true
      },
      "title": {
        "type": "string",
        "description": "Article title when present",
        "nullable": true
      },
      "isArticle": {
        "type": "boolean",
        "description": "Own X Article identified from page",
        "nullable": true
      },
      "isTruncated": {
        "type": "boolean",
        "description": "Show more remains visible, if detectable",
        "nullable": true
      }
    }
  },
  "externalLinks": {
    "type": "array",
    "description": "External links in visible content",
    "items": {
      "type": "object",
      "properties": {
        "url": {
          "type": "string",
          "description": "Link target",
          "format": "url",
          "nullable": false
        },
        "expandedUrl": {
          "type": "string",
          "description": "Destination if disclosed",
          "format": "url",
          "nullable": true
        },
        "displayText": {
          "type": "string",
          "description": "Visible link label if any",
          "nullable": true
        },
        "title": {
          "type": "string",
          "description": "Link card title if present",
          "nullable": true
        },
        "domain": {
          "type": "string",
          "description": "Destination host if known",
          "nullable": true
        }
      }
    },
    "nullable": false
  },
  "media": {
    "type": "array",
    "description": "Attached media and visible previews",
    "items": {
      "type": "object",
      "properties": {
        "type": {
          "type": "string",
          "description": "image, video or gif",
          "nullable": false
        },
        "url": {
          "type": "string",
          "description": "Visible resource if available",
          "format": "url",
          "nullable": true
        },
        "previewUrl": {
          "type": "string",
          "description": "Thumbnail if available",
          "format": "url",
          "nullable": true
        },
        "altText": {
          "type": "string",
          "description": "Alt text if present",
          "nullable": true
        },
        "width": {
          "type": "integer",
          "description": "Natural width when loaded",
          "unit": "px",
          "nullable": true
        },
        "height": {
          "type": "integer",
          "description": "Natural height when loaded",
          "unit": "px",
          "nullable": true
        }
      }
    },
    "nullable": false
  },
  "repostedBy": {
    "type": "string",
    "description": "Reposter handle if exposed",
    "nullable": true
  },
  "capturedAt": {
    "type": "string",
    "description": "Capture instant",
    "format": "date-time",
    "nullable": false
  }
};
export const feed = {
  "rank": {
    "type": "integer",
    "description": "One-based unique position",
    "unit": "position",
    "nullable": false
  },
  "tab": {
    "type": "string",
    "description": "Selected timeline",
    "nullable": false
  }
};
export const detail = {
  "comments": {
    "type": "array",
    "description": "Visible replies up to comment-limit",
    "items": {
      "type": "object",
      "properties": {
        "tweetId": {
          "type": "string",
          "description": "Exact post ID",
          "format": "id",
          "nullable": false
        },
        "url": {
          "type": "string",
          "description": "Canonical post link",
          "format": "url",
          "nullable": false
        },
        "authorName": {
          "type": "string",
          "description": "Display name when visible",
          "nullable": true
        },
        "authorHandle": {
          "type": "string",
          "description": "Account without @ when visible",
          "nullable": true
        },
        "text": {
          "type": "string",
          "description": "Rendered post or article body; null for media only",
          "nullable": true
        },
        "inReplyToTweetId": {
          "type": "string",
          "description": "Confirmed parent post ID if known",
          "format": "id",
          "nullable": true
        },
        "inReplyToAuthorHandle": {
          "type": "string",
          "description": "Parent account if known",
          "nullable": true
        },
        "replyDepth": {
          "type": "integer",
          "description": "Depth from main post; zero when unknown",
          "unit": "levels",
          "nullable": false
        },
        "publishedAt": {
          "type": "string",
          "description": "Time with timezone if available to minute or better",
          "format": "date-time",
          "nullable": true
        },
        "publishedAtText": {
          "type": "string",
          "description": "Time as rendered, if present",
          "nullable": true
        },
        "likeCount": {
          "type": "integer",
          "description": "Exact likes if available",
          "unit": "likes",
          "nullable": true
        },
        "replyCount": {
          "type": "integer",
          "description": "Exact replies if available",
          "unit": "replies",
          "nullable": true
        },
        "repostCount": {
          "type": "integer",
          "description": "Exact reposts if available",
          "unit": "reposts",
          "nullable": true
        },
        "isAuthor": {
          "type": "boolean",
          "description": "Same author if known",
          "nullable": true
        },
        "isTruncated": {
          "type": "boolean",
          "description": "Show more remains visible, if detectable",
          "nullable": true
        },
        "externalLinks": {
          "type": "array",
          "description": "External links in visible content",
          "items": {
            "type": "object",
            "properties": {
              "url": {
                "type": "string",
                "description": "Link target",
                "format": "url",
                "nullable": false
              },
              "expandedUrl": {
                "type": "string",
                "description": "Destination if disclosed",
                "format": "url",
                "nullable": true
              },
              "displayText": {
                "type": "string",
                "description": "Visible link label if any",
                "nullable": true
              },
              "title": {
                "type": "string",
                "description": "Link card title if present",
                "nullable": true
              },
              "domain": {
                "type": "string",
                "description": "Destination host if known",
                "nullable": true
              }
            }
          },
          "nullable": false
        }
      }
    },
    "nullable": false
  },
  "thread": {
    "type": "array",
    "description": "Numbered or explicitly linked continuations, main post excluded",
    "items": {
      "type": "object",
      "properties": {
        "position": {
          "type": "integer",
          "description": "One-based continuation position",
          "unit": "position",
          "nullable": false
        },
        "tweetId": {
          "type": "string",
          "description": "Exact post ID",
          "format": "id",
          "nullable": false
        },
        "url": {
          "type": "string",
          "description": "Canonical post link",
          "format": "url",
          "nullable": false
        },
        "authorHandle": {
          "type": "string",
          "description": "Thread author",
          "nullable": false
        },
        "text": {
          "type": "string",
          "description": "Rendered post or article body; null for media only",
          "nullable": true
        },
        "publishedAt": {
          "type": "string",
          "description": "Time with timezone if available to minute or better",
          "format": "date-time",
          "nullable": true
        },
        "publishedAtText": {
          "type": "string",
          "description": "Time as rendered, if present",
          "nullable": true
        },
        "likeCount": {
          "type": "integer",
          "description": "Exact likes if available",
          "unit": "likes",
          "nullable": true
        },
        "replyCount": {
          "type": "integer",
          "description": "Exact replies if available",
          "unit": "replies",
          "nullable": true
        },
        "repostCount": {
          "type": "integer",
          "description": "Exact reposts if available",
          "unit": "reposts",
          "nullable": true
        },
        "isTruncated": {
          "type": "boolean",
          "description": "Show more remains visible, if detectable",
          "nullable": true
        },
        "externalLinks": {
          "type": "array",
          "description": "External links in visible content",
          "items": {
            "type": "object",
            "properties": {
              "url": {
                "type": "string",
                "description": "Link target",
                "format": "url",
                "nullable": false
              },
              "expandedUrl": {
                "type": "string",
                "description": "Destination if disclosed",
                "format": "url",
                "nullable": true
              },
              "displayText": {
                "type": "string",
                "description": "Visible link label if any",
                "nullable": true
              },
              "title": {
                "type": "string",
                "description": "Link card title if present",
                "nullable": true
              },
              "domain": {
                "type": "string",
                "description": "Destination host if known",
                "nullable": true
              }
            }
          },
          "nullable": false
        },
        "media": {
          "type": "array",
          "description": "Attached media and visible previews",
          "items": {
            "type": "object",
            "properties": {
              "type": {
                "type": "string",
                "description": "image, video or gif",
                "nullable": false
              },
              "url": {
                "type": "string",
                "description": "Visible resource if available",
                "format": "url",
                "nullable": true
              },
              "previewUrl": {
                "type": "string",
                "description": "Thumbnail if available",
                "format": "url",
                "nullable": true
              },
              "altText": {
                "type": "string",
                "description": "Alt text if present",
                "nullable": true
              },
              "width": {
                "type": "integer",
                "description": "Natural width when loaded",
                "unit": "px",
                "nullable": true
              },
              "height": {
                "type": "integer",
                "description": "Natural height when loaded",
                "unit": "px",
                "nullable": true
              }
            }
          },
          "nullable": false
        }
      }
    },
    "nullable": false
  },
  "isEdited": {
    "type": "boolean",
    "description": "Edit marker if observed",
    "nullable": true
  },
  "readingMinutes": {
    "type": "integer",
    "description": "Article reading time when shown",
    "unit": "minutes",
    "nullable": true
  },
  "requestedUrl": {
    "type": "string",
    "description": "Original requested address",
    "format": "url",
    "nullable": false
  },
  "commentSource": {
    "type": "string",
    "description": "api or dom; null if skipped",
    "nullable": true
  },
  "commentsTruncated": {
    "type": "boolean",
    "description": "More replies may exist; null when unknown",
    "nullable": true
  },
  "threadTruncated": {
    "type": "boolean",
    "description": "Thread incomplete; null when unknown",
    "nullable": true
  }
};
