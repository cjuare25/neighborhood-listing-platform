import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

def load(name):
    return json.loads(Path(name).read_text())

def digest(value):
    encoded = json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
    ).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()

branch = subprocess.check_output(
    ["git", "branch", "--show-current"], text=True,
).strip()
assert branch == "feature/media-copy-pipeline", "Unexpected branch."

brief_path = Path("content/lab7/brief.json")
publications_path = Path("content/lab7/approved/publications.json")
assets_path = Path("content/lab7/approved/assets.json")

brief = load(brief_path)
assert brief["status"] == "draft", "Brief already reviewed; preserved it."
assert load(publications_path) == [], "Existing publications preserved."
assert load(assets_path) == [], "Existing asset approvals preserved."

drafts = load("docs/lab7/ai/raw/chatgpt-variants.json")
variant = next(
    item for item in drafts["variants"] if item["id"] == "chatgpt-1"
)
assert variant["briefId"] == brief["id"]
assert 0 < len(variant["text"]) <= 119
assert variant["text"] == variant["text"].strip()
assert all(ord(character) >= 32 and ord(character) != 127
           for character in variant["text"])

gemini_path = Path("docs/lab7/ai/raw/gemini-extract.json")
gemini = load(gemini_path)
assert "reviewOfChatGPTDrafts" in gemini

build = load("docs/evidence/lab7/image-build.json")
approved_assets = []
for asset in build["assets"]:
    for width in [640, 1280]:
        derivative = next(
            item for item in asset["derivatives"]
            if item["width"] == width and item["format"] == "webp"
        )
        actual = hashlib.sha256(
            Path(derivative["path"]).read_bytes()
        ).hexdigest()
        assert actual == derivative["sha256"], (
            "Image changed since generation; review it again."
        )

    derivative = next(
        item for item in asset["derivatives"]
        if item["width"] == 1280 and item["format"] == "webp"
    )
    approved_assets.append({
        "key": asset["key"],
        "url": derivative["url"],
        "width": 1280,
        "height": 720,
        "alt": asset["alt"],
        "creator": asset["creator"],
        "sourceUrl": asset["sourceUrl"],
        "license": asset["license"],
        "licenseUrl": asset["licenseUrl"],
        "attribution": asset["attribution"],
        "notice": asset["purpose"],
        "sha256": derivative["sha256"],
    })

print("\nFICTIONAL CLASSROOM CONTENT — NOT A REAL COMMERCIAL OFFER")
print("\nSOURCE FACTS")
for key, value in brief["facts"].items():
    print(key + ": " + value)

print("\nSELECTED COPY")
print(variant["text"])
print("Characters:", len(variant["text"]))

print("\nIMAGE TEXT AND ATTRIBUTION")
for asset in approved_assets:
    print("\n" + asset["key"])
    print("Alt text:", asset["alt"])
    print("Notice:", asset["notice"])
    print("Attribution:", asset["attribution"])
    print("Source:", asset["sourceUrl"])
    print("License:", asset["licenseUrl"])

print(
    "\nBefore continuing, inspect both the 640px and 1280px WebP crops "
    "for each image in public/assets/lab7/."
)
reviewer = input("\nYour full name as human reviewer: ").strip()
assert 1 <= len(reviewer) <= 120
assert not any(ord(character) < 32 for character in reviewer)

image_confirmation = input(
    "After inspecting all four crops, type IMAGES REVIEWED: "
)
assert image_confirmation == "IMAGES REVIEWED", "No approval recorded."

copy_confirmation = input(
    "To approve the fictional brief, selected sentence, and image text, "
    "type APPROVE CHATGPT-1: "
)
assert copy_confirmation == "APPROVE CHATGPT-1", "No approval recorded."

model = input(
    "Gemini model name shown in AI Studio "
    "(press Enter if you did not record it): "
).strip()

stamp = datetime.now(timezone.utc).isoformat(
    timespec="milliseconds"
).replace("+00:00", "Z")

brief.update({
    "status": "approved",
    "reviewedBy": reviewer,
    "reviewedAt": stamp,
})
facts = {
    key: brief[key]
    for key in [
        "demonstration", "businessName", "offer", "address",
        "startsAt", "endsAt", "destinationUrl",
    ]
}

publication = {
    "id": "echo-demo-coffee-publication-v1",
    "briefId": brief["id"],
    "briefVersion": brief["version"],
    "sourceBriefSha256": digest(brief),
    "sourceVariantId": variant["id"],
    "status": "approved",
    "text": variant["text"],
    "sourceFacts": facts,
    "approvedBy": reviewer,
    "approvedAt": stamp,
}

for asset in approved_assets:
    asset.update({
        "status": "approved",
        "approvedBy": reviewer,
        "approvedAt": stamp,
    })

review = {
    "reviewedBy": reviewer,
    "reviewedAt": stamp,
    "scope": "Fictional classroom content only",
    "briefId": brief["id"],
    "sourceBriefSha256": publication["sourceBriefSha256"],
    "selectedVariantId": variant["id"],
    "selectedText": variant["text"],
    "imageKeys": [asset["key"] for asset in approved_assets],
    "imageConfirmation": image_confirmation,
    "copyConfirmation": copy_confirmation,
    "geminiModel": model or "Not recorded",
    "realBusinessAuthorizationClaimed": False,
}

review_path = Path("docs/lab7/reviews/human-approval-v1.json")
assert not review_path.exists(), "Existing review preserved."
review_path.parent.mkdir(parents=True, exist_ok=True)

def save(path, value):
    Path(path).write_text(json.dumps(value, indent=2) + "\n")

save(brief_path, brief)
save(publications_path, [publication])
save(assets_path, approved_assets)
save(review_path, review)

if model:
    gemini["modelVersion"] = model
    save(gemini_path, gemini)

print("\nRecorded your human review.")
print("Approved copy is separate from raw AI drafts.")
print("The application must be rebuilt and restarted to display these changes.")
