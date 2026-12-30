// Existing auto-mode comment reader. Never invoked in dom mode.
export const legacy = `
        const fetchCommentsFromApi = async tweetId => {
          try {
            const variables = {
              focalTweetId: tweetId,
              with_rux_injections: false,
              rankingMode: 'Relevance',
              includePromotedContent: true,
              withCommunity: true,
              withQuickPromoteEligibilityTweetFields: true,
              withBirdwatchNotes: true,
              withVoice: true,
            };
            const features = {
              rweb_video_screen_enabled: false,
              rweb_cashtags_enabled: true,
              profile_label_improvements_pcf_label_in_post_enabled: true,
              responsive_web_profile_redirect_enabled: false,
              rweb_tipjar_consumption_enabled: false,
              verified_phone_label_enabled: false,
              creator_subscriptions_tweet_preview_api_enabled: true,
              responsive_web_graphql_timeline_navigation_enabled: true,
              responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
              premium_content_api_read_enabled: false,
              communities_web_enable_tweet_community_results_fetch: true,
              c9s_tweet_anatomy_moderator_badge_enabled: true,
              responsive_web_grok_analyze_button_fetch_trends_enabled: false,
              responsive_web_grok_analyze_post_followups_enabled: true,
              rweb_cashtags_composer_attachment_enabled: true,
              responsive_web_jetfuel_frame: true,
              responsive_web_grok_share_attachment_enabled: true,
              responsive_web_grok_annotations_enabled: true,
              articles_preview_enabled: true,
              responsive_web_edit_tweet_api_enabled: true,
              graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
              view_counts_everywhere_api_enabled: true,
              longform_notetweets_consumption_enabled: true,
              responsive_web_twitter_article_tweet_consumption_enabled: true,
              content_disclosure_indicator_enabled: true,
              content_disclosure_ai_generated_indicator_enabled: true,
              responsive_web_grok_show_grok_translated_post: true,
              responsive_web_grok_analysis_button_from_backend: true,
              post_ctas_fetch_enabled: true,
              freedom_of_speech_not_reach_fetch_enabled: true,
              standardized_nudges_misinfo: true,
              tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
              longform_notetweets_rich_text_read_enabled: true,
              longform_notetweets_inline_media_enabled: false,
              responsive_web_grok_image_annotation_enabled: true,
              responsive_web_grok_imagine_annotation_enabled: true,
              responsive_web_grok_community_note_auto_translation_is_enabled: true,
              responsive_web_enhance_cards_enabled: false,
            };
            const fieldToggles = {
              withArticleRichContentState: true,
              withArticlePlainText: false,
              withArticleSummaryText: true,
              withArticleVoiceOver: true,
              withGrokAnalyze: false,
              withDisallowedReplyControls: false,
            };
            const apiUrl = 'https://x.com/i/api/graphql/_i0BBmP_dK_ZLFa2Y-ei9Q/TweetDetail?variables=' +
              encodeURIComponent(JSON.stringify(variables)) +
              '&features=' + encodeURIComponent(JSON.stringify(features)) +
              '&fieldToggles=' + encodeURIComponent(JSON.stringify(fieldToggles));
            const ct0 = document.cookie.match(/(?:^|; )ct0=([^;]+)/)?.[1] || '';
            const response = await fetch(apiUrl, {
              signal: AbortSignal.timeout(8000),
              credentials: 'include',
              headers: {
                authorization: 'Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA',
                'x-csrf-token': decodeURIComponent(ct0),
                'x-twitter-active-user': 'yes',
                'x-twitter-auth-type': 'OAuth2Session',
                'x-twitter-client-language': 'en',
              },
            });
            if (!response.ok) return null;
            const json = await response.json();
            const instructions = json?.data?.threaded_conversation_with_injections_v2?.instructions;
            if (!Array.isArray(instructions)) return null;
            const entries = instructions.flatMap(instruction => instruction.entries || []);
            const comments = new Map();
            const parents = new Map();
            const addTweet = tweet => {
              const result = tweet?.tweet_results?.result;
              const id = result?.rest_id;
              const user = result?.core?.user_results?.result?.core;
              const legacy = result?.legacy || {};
              const rawText = result?.legacy?.full_text || result?.note_tweet?.note_tweet_results?.result?.text || '';
              const text = clean(rawText.replace(/^(@[A-Za-z0-9_]{1,15}\\s+)+/, ''));
              if (!id || id === tweetId) return;
              const inReplyToTweetId = legacy.in_reply_to_status_id_str || '';
              if (inReplyToTweetId) parents.set(id, inReplyToTweetId);
              if (!user?.screen_name || !text || comments.has(id)) return;
              comments.set(id, {
                tweetId: id,
                publishedAt: legacy.created_at ? new Date(legacy.created_at).toISOString() : null,
                publishedAtText: legacy.created_at || null,
                likeCount: legacy.favorite_count ?? null, replyCount: legacy.reply_count ?? null,
                repostCount: legacy.retweet_count ?? null,
                isTruncated: legacy.truncated ?? null,
                externalLinks: (legacy.entities?.urls||[]).filter(l=>l.url).map(l=>({
                  url:l.url, expandedUrl:l.expanded_url||null, displayText:l.display_url||null,
                  title:null,domain:URL.canParse(l.expanded_url)?new URL(l.expanded_url).hostname:null
                })),
                authorName: user.name || '',
                authorHandle: user.screen_name,
                text,
                url: canonicalUrl(user.screen_name, id, ''),
                inReplyToTweetId,
                inReplyToAuthorHandle: legacy.in_reply_to_screen_name || '',
                replyDepth: !inReplyToTweetId ? 0 : inReplyToTweetId === tweetId ? 1 : 2,
              });
            };
            entries.forEach(entry => {
              if (entry?.content?.itemContent) addTweet(entry.content.itemContent);
              (entry?.content?.items || []).forEach(item => addTweet(item?.item?.itemContent));
            });
            // The conversation response also contains the focal post's ancestors.
            return [...comments.values()].filter(comment => {
              const seen = new Set([comment.tweetId]);
              let parent = comment.inReplyToTweetId;
              while (parent && !seen.has(parent)) {
                if (parent === tweetId) return true;
                seen.add(parent);
                parent = parents.get(parent);
              }
              return false;
            }).slice(0, limit);
          } catch {
            return null;
          }
        };

`;
