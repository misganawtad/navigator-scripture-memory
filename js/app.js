$(document).on("pagecreate", "#home", function () {
    var $langSelect = $("#lang-select");
    var $langBlocks = $(".lang-content");
    var MAX_FRONT_VERSES = 5;
    var activeSlideIndex = 0;

    // --- HELPER: STORAGE READ / WRITE ---

    function getFrontVerseIds() {
        try {
            var raw = localStorage.getItem("frontVerses");
            var parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed.slice(0, MAX_FRONT_VERSES) : [];
        } catch (e) {
            return [];
        }
    }

    function setFrontVerseIds(ids) {
        localStorage.setItem("frontVerses", JSON.stringify(ids.slice(0, MAX_FRONT_VERSES)));
    }

    function getCachedVersesMap() {
        try {
            var raw = localStorage.getItem("cachedFrontVerses");
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function setCachedVersesMap(map) {
        localStorage.setItem("cachedFrontVerses", JSON.stringify(map));
    }

    function clampSlideIndex(totalCount) {
        if (totalCount <= 0) {
            activeSlideIndex = 0;
        } else if (activeSlideIndex < 0) {
            activeSlideIndex = 0;
        } else if (activeSlideIndex >= totalCount) {
            activeSlideIndex = totalCount - 1;
        }
    }

    // --- 1. CORE LOADING LOGIC ---

    function loadPanelOnce(panelId) {
        var $panel = $(panelId);
        if (!$panel.length) return;
        if ($panel.data("loaded")) return;

        var src = $panel.attr("data-src");
        if (!src) return;

        $panel.load(src, function () {
            $panel.data("loaded", true);
            $panel.trigger("create");

            restoreCheckboxStates($panel);
            updateTopDisplay();
        });
    }

    // --- 2. FRONT VERSES SINGLE-SLIDE DISPLAY LOGIC (UP TO 5) ---

    function extractVerseData(verseId) {
        var $checkbox = $('.current-verse-checkbox[data-verse-id="' + verseId + '"]').first();
        if (!$checkbox.length) return null;

        var $container = $checkbox.closest('[data-role="collapsible"]');
        var title = $container.find("h3").first().text()
            .replace(/click to (collapse|expand) contents/gi, "").trim();
        var content = $container.find("p").first().text().trim();

        return {
            id: verseId,
            title: title,
            content: content
        };
    }

    function getAvailableSlides(ids) {
        var cacheMap = getCachedVersesMap();
        var cacheUpdated = false;
        var slides = [];

        ids.forEach(function (id) {
            var liveData = extractVerseData(id);
            if (liveData && (liveData.title || liveData.content)) {
                cacheMap[id] = { title: liveData.title, content: liveData.content };
                cacheUpdated = true;
                slides.push(liveData);
            } else if (cacheMap[id]) {
                slides.push({
                    id: id,
                    title: cacheMap[id].title,
                    content: cacheMap[id].content
                });
            }
        });

        if (cacheUpdated) {
            setCachedVersesMap(cacheMap);
        }

        return slides;
    }

    function updateTopDisplay() {
        var ids = getFrontVerseIds();
        var $display = $("#current-verse-display");
        var $displayText = $("#display-text");
        var $counter = $("#front-counter");
        var $prevBtn = $("#front-prev-btn");
        var $nextBtn = $("#front-next-btn");
        var $dots = $("#front-dots");

        if (!ids.length) {
            activeSlideIndex = 0;
            $display.hide();
            $displayText.empty();
            $dots.empty();
            return;
        }

        var slides = getAvailableSlides(ids);
        if (!slides.length) {
            $display.hide();
            return;
        }

        clampSlideIndex(slides.length);
        var current = slides[activeSlideIndex];

        $displayText.html(
            "<strong>" + current.title + "</strong><br>" +
            "<span>" + current.content + "</span>"
        );

        $counter.text((activeSlideIndex + 1) + " / " + slides.length);

        var hasMultiple = slides.length > 1;
        $prevBtn.toggle(hasMultiple).prop("disabled", activeSlideIndex <= 0);
        $nextBtn.toggle(hasMultiple).prop("disabled", activeSlideIndex >= slides.length - 1);

        if (hasMultiple) {
            var dotHtml = slides.map(function (_, idx) {
                var activeClass = idx === activeSlideIndex ? " active" : "";
                return '<button type="button" class="front-dot' + activeClass + '" data-slide-index="' + idx + '" aria-label="Verse ' + (idx + 1) + '"></button>';
            }).join("");
            $dots.html(dotHtml).show();
        } else {
            $dots.empty().hide();
        }

        $display.show();
    }

    function goToSlide(newIndex) {
        var total = getFrontVerseIds().length;
        if (total <= 1) return;
        if (newIndex < 0) newIndex = 0;
        if (newIndex >= total) newIndex = total - 1;
        if (newIndex === activeSlideIndex) return;
        activeSlideIndex = newIndex;
        updateTopDisplay();
    }

    $(document).on("click", "#front-prev-btn", function (e) {
        e.preventDefault();
        goToSlide(activeSlideIndex - 1);
    });

    $(document).on("click", "#front-next-btn", function (e) {
        e.preventDefault();
        goToSlide(activeSlideIndex + 1);
    });

    $(document).on("click", ".front-dot", function (e) {
        e.preventDefault();
        var idx = parseInt($(this).attr("data-slide-index"), 10);
        if (!isNaN(idx)) {
            goToSlide(idx);
        }
    });

    // Horizontal swipe (touch) and horizontal drag (mouse) on the slider viewport
    var pointerStartX = null;
    var pointerStartY = null;
    var SWIPE_THRESHOLD = 40;

    function handleSwipeEnd(endX, endY) {
        if (pointerStartX === null || pointerStartY === null) return;
        var dx = endX - pointerStartX;
        var dy = endY - pointerStartY;
        pointerStartX = null;
        pointerStartY = null;

        // Ignore mostly vertical gestures so page scrolling feels natural
        if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) {
                // Swiped left -> next verse
                goToSlide(activeSlideIndex + 1);
            } else {
                // Swiped right -> previous verse
                goToSlide(activeSlideIndex - 1);
            }
        }
    }

    $(document).on("touchstart", "#front-slider-viewport", function (e) {
        var touch = e.originalEvent.touches && e.originalEvent.touches[0];
        if (touch) {
            pointerStartX = touch.clientX;
            pointerStartY = touch.clientY;
        }
    });

    $(document).on("touchend", "#front-slider-viewport", function (e) {
        var touch = e.originalEvent.changedTouches && e.originalEvent.changedTouches[0];
        if (touch) {
            handleSwipeEnd(touch.clientX, touch.clientY);
        }
    });

    $(document).on("mousedown", "#front-slider-viewport", function (e) {
        if ($(e.target).closest(".front-nav-btn").length) return;
        pointerStartX = e.clientX;
        pointerStartY = e.clientY;
    });

    $(document).on("mouseup", "#front-slider-viewport", function (e) {
        if (pointerStartX !== null) {
            handleSwipeEnd(e.clientX, e.clientY);
        }
    });

    function restoreCheckboxStates($scope) {
        var ids = getFrontVerseIds();
        var $root = $scope && $scope.length ? $scope : $(document);

        $root.find(".current-verse-checkbox").each(function () {
            var $cb = $(this);
            var vid = $cb.attr("data-verse-id");
            var shouldCheck = ids.indexOf(vid) !== -1;

            if ($cb.is(":checked") !== shouldCheck) {
                $cb.prop("checked", shouldCheck);
                if ($cb.data("mobileCheckboxradio")) {
                    $cb.checkboxradio("refresh");
                }
            }
        });
    }

    // Handle checkbox change (Up to 5 verses)
    $(document).on("change", ".current-verse-checkbox", function () {
        var $checkbox = $(this);
        var verseId = $checkbox.attr("data-verse-id");
        if (!verseId) return;

        var ids = getFrontVerseIds();
        var idx = ids.indexOf(verseId);

        if ($checkbox.is(":checked")) {
            if (idx === -1) {
                if (ids.length >= MAX_FRONT_VERSES) {
                    $checkbox.prop("checked", false);
                    if ($checkbox.data("mobileCheckboxradio")) {
                        $checkbox.checkboxradio("refresh");
                    }
                    alert("You can put up to " + MAX_FRONT_VERSES + " verses at the front. Uncheck one first.");
                    return;
                }
                ids.push(verseId);
                activeSlideIndex = ids.length - 1;
            }
        } else {
            if (idx !== -1) {
                ids.splice(idx, 1);
            }
            var cacheMap = getCachedVersesMap();
            if (cacheMap[verseId]) {
                delete cacheMap[verseId];
                setCachedVersesMap(cacheMap);
            }
        }

        setFrontVerseIds(ids);
        restoreCheckboxStates($(document));
        updateTopDisplay();
    });

    // --- 3. COPY LOGIC ---

    $(document).on("click", ".copy-btn", function (e) {
        e.preventDefault();
        var $btn = $(this);
        var $container = $btn.closest('[data-role="collapsible"]');

        var title = $container.find("h3 a").contents().filter(function () {
            return this.nodeType === 3;
        }).text().trim();

        if (!title) {
            title = $container.find("h3").first().text()
                .replace(/click to (collapse|expand) contents/gi, "").trim();
        }

        var content = $container.find("p").first().text().trim();
        var fullText = title + "\n" + content;

        navigator.clipboard.writeText(fullText).then(function () {
            var originalText = $btn.text();
            $btn.text("Copied!").addClass("ui-state-disabled");

            setTimeout(function () {
                $btn.text(originalText).removeClass("ui-state-disabled");
            }, 2000);
        });
    });

    // --- 4. LANGUAGE & NAVIGATION LOGIC ---

    function showLanguage(lang) {
        $langBlocks.hide();
        var $activeLang = $langBlocks.filter('[data-lang="' + lang + '"]').show();

        var activeHref = $activeLang.find(".ui-navbar a.ui-btn-active").attr("href");
        if (activeHref) loadPanelOnce(activeHref);
    }

    var savedLang = localStorage.getItem("preferredLanguage") || "am";
    $langSelect.val(savedLang);
    showLanguage(savedLang);

    $langSelect.on("change", function () {
        var lang = $(this).val();
        localStorage.setItem("preferredLanguage", lang);
        showLanguage(lang);
        updateTopDisplay();
    });

    $(document).on("click", "[data-role='tabs'] .ui-navbar a", function () {
        var href = $(this).attr("href");
        loadPanelOnce(href);
    });

    // Initialize display on startup
    updateTopDisplay();
});
