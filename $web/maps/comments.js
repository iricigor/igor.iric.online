(function () {
    "use strict";

    var status = document.getElementById("comments-status");
    status.textContent = "Loading comments from GraphComment...";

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
            countPerPage: 1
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
