(function () {
    "use strict";

    var status = document.getElementById("comments-status");
    var latestText = document.getElementById("latest-comment-text");
    var latestMeta = document.getElementById("latest-comment-meta");
    var latestRequest = 0;
    status.textContent = "Loading comments from GraphComment...";

    async function loadLatestComment() {
        var request = ++latestRequest;
        latestText.textContent = "Loading the latest comment...";
        latestMeta.hidden = true;

        try {
            // This public endpoint also powers GraphComment's own recent-comments widget.
            var response = await fetch("https://graphcomment.com/api/pub/Igor-Iric-Maps/widget?type=last_comments&limit=1", {
                signal: AbortSignal.timeout(10000),
                credentials: "omit"
            });
            if (!response.ok) {
                throw new Error("GraphComment returned HTTP " + response.status);
            }
            var comments = await response.json();
            if (!Array.isArray(comments)) {
                throw new Error("GraphComment returned an invalid comment list.");
            }
            if (request !== latestRequest) {
                return;
            }
            var comment = comments.find(function (item) {
                return item && item.status === "approved" && !item.shadow;
            });
            if (!comment) {
                latestText.textContent = "No comments yet. Be the first to join the discussion.";
                return;
            }
            var date = new Date(comment.created_at);
            if (typeof comment.content !== "string" || !comment.cached_author ||
                typeof comment.cached_author.username !== "string" || !Number.isFinite(date.getTime())) {
                throw new Error("GraphComment returned an invalid comment.");
            }
            var template = document.createElement("template");
            template.innerHTML = comment.content;
            var text = template.content.textContent.replace(/\s+/g, " ").trim();
            latestText.textContent = text.length > 240 ? text.slice(0, 237) + "..." : text;
            document.getElementById("latest-comment-author").textContent = comment.cached_author.username;
            var time = document.getElementById("latest-comment-date");
            time.dateTime = date.toISOString();
            time.textContent = date.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" });
            latestMeta.hidden = false;
        } catch (error) {
            if (request === latestRequest) {
                latestText.textContent = "The latest comment is unavailable. You can still open the discussion below.";
                latestMeta.hidden = true;
                console.warn("Could not load the latest GraphComment comment.", error);
            }
        }
    }

    loadLatestComment();

    function showError() {
        status.hidden = false;
        status.textContent = "Comments could not be loaded. Please refresh the page to try again. You can still explore all the maps below.";
    }

    var timeout = window.setTimeout(showError, 20000);

    window.__semio__params = {
        graphcommentId: "Igor-Iric-Maps",
        behaviour: {
            uid: "isometric-maps",
            url: "https://igor.iric.online/maps/",
            sort: "newest",
            countPerPage: 10
        },
        statistics: {
            pageTitle: "Isometric Maps",
            category: "Maps"
        }
    };

    window.__semio__onGcLoaded = function () {
        window.clearTimeout(timeout);
        status.hidden = true;
    };

    window.__semio__gcOnComment = function (comment) {
        if (comment && comment.status === "approved") {
            loadLatestComment();
        }
    };

    var script = document.createElement("script");
    script.async = true;
    script.src = "https://integration.graphcomment.com/gc_graphlogin.js";
    script.onload = function () {
        window.__semio__gc_graphlogin(window.__semio__params);
    };
    script.onerror = function () {
        window.clearTimeout(timeout);
        showError();
    };
    document.head.appendChild(script);
})();
