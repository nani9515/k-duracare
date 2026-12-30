"""Provider boundary for a legally licensed face detection/recognition model.

Do not silently substitute an unlicensed pretrained model. Implement the
provider using a model whose weights and intended deployment are approved.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Optional
import os


@dataclass
class FaceMatch:
    employee_id: str
    similarity: float
    quality: float
    liveness_passed: bool


class FaceProvider(ABC):
    @abstractmethod
    def embed(self, image_bytes: bytes) -> list[float]:
        """Return a normalized embedding after face-count and quality checks."""

    @abstractmethod
    def match(self, image_bytes: bytes, enrolled_profiles: list[dict]) -> Optional[FaceMatch]:
        """Return a match only when threshold, quality and liveness pass."""


class UnconfiguredFaceProvider(FaceProvider):
    def __init__(self):
        self.model_path = Path(os.getenv('FACE_MODEL_PATH', './models/face-recognition.onnx'))
        # Intentionally false until a reviewed, licensed model adapter is implemented.
        self.ready = False

    def embed(self, image_bytes: bytes) -> list[float]:
        raise RuntimeError('A licensed face model provider has not been configured.')

    def match(self, image_bytes: bytes, enrolled_profiles: list[dict]) -> Optional[FaceMatch]:
        raise RuntimeError('A licensed face model provider has not been configured.')


def get_face_provider() -> FaceProvider:
    # Replace this factory with the implementation for the approved model.
    return UnconfiguredFaceProvider()
