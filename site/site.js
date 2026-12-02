// Local LLM Lab website: the live-token hero, the agent chat replay, and the download button.
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");

  // --- Hero: a real answer from SmolLM2, replayed token by token ------------------------
  var answer = document.getElementById("tk-answer");
  var list = document.getElementById("tk-list");
  var label = document.getElementById("tk-label");
  var shown = (function (t) { return t.replace(/^ /, "·").replace(/\n/g, "⏎"); });

  function renderCandidates(tok, index) {
    label.textContent = "Word " + (index + 1) + ": the words it considered";
    list.innerHTML = "";
    tok.top.forEach(function (c, i) {
      var li = document.createElement("li");
      if (i === 0) li.className = "picked";
      var pct = Math.round(c[1] * 1000) / 10;
      li.innerHTML = '<span class="c-text"></span><span class="c-bar"><i style="width:' + Math.max(2, c[1] * 100) + '%"></i></span><span class="c-pct">' + pct.toFixed(1) + "%</span>";
      li.querySelector(".c-text").textContent = shown(c[0]);
      list.appendChild(li);
    });
  }

  function start(data) {
    var tokens = data.tokens;
    var spans = [];
    var current = -1;
    var auto = null;
    var userTook = false;

    function select(i) {
      if (current >= 0 && spans[current]) spans[current].classList.remove("on");
      current = i;
      spans[i].classList.add("on");
      renderCandidates(tokens[i], i);
    }

    tokens.forEach(function (t, i) {
      var s = document.createElement("span");
      s.className = "tok" + (t.p < 0.5 ? " unsure" : "");
      s.textContent = t.text;
      s.tabIndex = 0;
      s.title = Math.round(t.p * 100) + "% likely";
      var pick = function () { userTook = true; if (auto) clearInterval(auto); select(i); };
      s.addEventListener("mouseenter", pick);
      s.addEventListener("focus", pick);
      s.addEventListener("click", pick);
      spans.push(s);
    });

    // The words the model was least sure about make the best examples.
    var unsure = tokens.map(function (t, i) { return [t.p, i]; }).filter(function (x) { return x[0] < 0.5; }).map(function (x) { return x[1]; });

    function cycle() {
      var k = 0;
      auto = setInterval(function () {
        if (userTook) return clearInterval(auto);
        select(unsure[k % unsure.length]);
        k++;
      }, 2200);
    }

    if (reduce) {
      spans.forEach(function (s) { answer.appendChild(s); });
      select(unsure[0] || 0);
      return;
    }
    var i = 0;
    var tick = setInterval(function () {
      if (i >= spans.length) {
        clearInterval(tick);
        if (!userTook) { select(unsure[0] || 0); cycle(); }
        return;
      }
      answer.appendChild(spans[i]);
      if (!userTook) select(i);
      i++;
    }, 90);
  }

  if (answer) {
    fetch("tokens.json").then(function (r) { return r.json(); }).then(start).catch(function () {
      answer.textContent = "A GPU (Graphics Processing Unit) is a specialized computer component that processes and displays images, videos, and other visual content.";
    });
  }

  // --- Agent: replay the recorded run when it scrolls into view ----------------------------
  var chat = document.getElementById("chat");
  if (chat && !reduce && "IntersectionObserver" in window) {
    var items = Array.prototype.slice.call(chat.children);
    items.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      var e = entries[0];
      // In view, or already scrolled past (a jump from the menu, a fast scroll): replay it.
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
      io.disconnect();
      items.forEach(function (el, k) { setTimeout(function () { el.classList.add("shown"); }, 250 + k * 520); });
    }, { threshold: 0.2 });
    io.observe(chat);
  }

  // --- Download: point the main button at this visitor's system ---------------------------
  var ua = navigator.userAgent;
  var os = /Windows/i.test(ua) ? "win" : /Mac/i.test(ua) && !/iPhone|iPad/i.test(ua) ? "mac" : /Linux/i.test(ua) && !/Android/i.test(ua) ? "linux" : null;
  var card = os && document.querySelector('.dl[data-os="' + os + '"]');
  var btn = document.getElementById("dl-main");
  var link = card && card.querySelector("a");
  if (link && btn) {
    btn.href = link.href;
    btn.textContent = "Download for " + card.querySelector(".dl-os").textContent;
    card.classList.add("dl-you");
  }
})();
