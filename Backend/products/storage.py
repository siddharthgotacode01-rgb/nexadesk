import cloudinary.uploader
import cloudinary.utils
from django.core.files.storage import Storage


class CloudinaryMediaStorage(Storage):
    """Django 6+ compatible media storage using the official Cloudinary SDK."""

    def _save(self, name, content):
        result = cloudinary.uploader.upload(
            content,
            folder="nexadesk/products",
            resource_type="image",
        )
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