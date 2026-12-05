// বিজ্ঞাপন (rewarded ad)।
// এটি এখন ডেমো: ৫ সেকেন্ডের কাউন্টডাউন দেখায়। আসল বিজ্ঞাপন (AdMob / Ad Manager ইত্যাদি)
// লাগাতে হলে শুধু showRewardedAd() ফাংশনটি বদলাতে হবে।
// বিজ্ঞাপন পুরো দেখা হলে onReward() কল করতে হবে।
function showRewardedAd(onReward) {
  const SECONDS = 5;
  const screen = document.getElementById('screenAd');
  const timer = document.getElementById('adTimer');
  const bar = document.getElementById('adBar');
  const done = document.getElementById('btnAdDone');
  const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);

  screen.classList.remove('hidden');
  done.classList.add('hidden');
  const start = Date.now();

  function tick() {
    const t = (Date.now() - start) / 1000;
    bar.style.width = Math.min(100, (t / SECONDS) * 100) + '%';
    if (t < SECONDS) {
      timer.textContent = bn(Math.ceil(SECONDS - t)) + ' সেকেন্ড অপেক্ষা করো…';
      setTimeout(tick, 100);
    } else {
      timer.textContent = 'ধন্যবাদ! বিজ্ঞাপন দেখা শেষ।';
      done.classList.remove('hidden');
    }
  }
  done.onclick = () => {
    screen.classList.add('hidden');
    onReward();
  };
  tick();
}
