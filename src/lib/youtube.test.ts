import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubePosterUrl,
} from "./youtube.ts";

describe("YouTube URL parser and privacy URL helpers", () => {
  it("extracts valid 11-character IDs across standard YouTube URL formats", () => {
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
      "dQw4w9WgXcQ"
    );
    assert.equal(
      extractYouTubeVideoId("https://youtube.com/watch?v=abc_123-XYZ&t=45s"),
      "abc_123-XYZ"
    );
    assert.equal(
      extractYouTubeVideoId("https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ"),
      "dQw4w9WgXcQ"
    );
    assert.equal(
      extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?si=tracking123"),
      "dQw4w9WgXcQ"
    );
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/shorts/9bZkp7q19f0"),
      "9bZkp7q19f0"
    );
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/embed/M7lc1UVf-VE"),
      "M7lc1UVf-VE"
    );
    assert.equal(
      extractYouTubeVideoId("https://www.youtube-nocookie.com/embed/M7lc1UVf-VE"),
      "M7lc1UVf-VE"
    );
    assert.equal(extractYouTubeVideoId("  dQw4w9WgXcQ  "), "dQw4w9WgXcQ");
  });

  it("rejects non-YouTube domains, XSS protocols, malformed IDs, and injection payloads", () => {
    assert.equal(extractYouTubeVideoId(""), null);
    assert.equal(extractYouTubeVideoId("   "), null);
    assert.equal(extractYouTubeVideoId("short"), null);
    assert.equal(extractYouTubeVideoId("toolongvideoid123"), null);
    assert.equal(extractYouTubeVideoId("javascript:alert(1)"), null);
    assert.equal(extractYouTubeVideoId("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(
      extractYouTubeVideoId("https://vimeo.com/123456789"),
      null
    );
    assert.equal(
      extractYouTubeVideoId("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ"),
      null
    );
    assert.equal(
      extractYouTubeVideoId("https://evil.example/?next=https://youtube.com/watch?v=dQw4w9WgXcQ"),
      null
    );
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ\"><script>"),
      null
    );
    assert.equal(
      extractYouTubeVideoId("https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ"),
      null
    );
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw"),
      null
    );
  });

  it("builds strict youtube-nocookie embed URLs and i.ytimg poster URLs", () => {
    assert.equal(
      getYouTubeEmbedUrl("dQw4w9WgXcQ"),
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&autoplay=1"
    );
    assert.equal(
      getYouTubePosterUrl("dQw4w9WgXcQ"),
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    );
    assert.throws(() => getYouTubeEmbedUrl("bad<id>"));
    assert.throws(() => getYouTubePosterUrl("https://evil.com/x"));
  });
});
