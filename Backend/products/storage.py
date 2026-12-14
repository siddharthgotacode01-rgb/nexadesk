import cloudinary.uploader
import cloudinary.utils
from django.core.exceptions import ValidationError
from django.core.files.storage import Storage


class CloudinaryMediaStorage(Storage):
    """Django 6+ compatible media storage using the official Cloudinary SDK."""

    def _save(self, name, content):
        if hasattr(content, "seek"):
            content.seek(0)

        try:
            result = cloudinary.uploader.upload(
                content,
                folder="nexadesk/products",
                resource_type="image",
            )
        except Exception as exc:
            raise ValidationError(f"Cloudinary upload failed: {exc}")

        public_id = result["public_id"]
        fmt = result.get("format")
        return f"{public_id}.{fmt}" if fmt else public_id

    def url(self, name):
        if name.startswith(("http://", "https://")):
            return name
        url, _ = cloudinary.utils.cloudinary_url(name, secure=True)
        return url

    def exists(self, name):
        return False