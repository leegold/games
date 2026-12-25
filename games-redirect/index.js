// games.leegold.com has no page of its own yet, so every path goes to leegold.com.
// The one-hour cache lets a games index replace this redirect later.
export default {
  fetch() {
    return new Response(null, {
      status: 301,
      headers: { Location: "https://leegold.com/", "Cache-Control": "public, max-age=3600" },
    });
  },
};
