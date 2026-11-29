"""从原始 MNIST 的四个 IDX/gzip 文件读取教材所用的三组样本。

默认从本文件旁的 mnist/ 目录读取，也可传入 data_dir 指定目录。
"""
import gzip
import struct
from pathlib import Path

import numpy as np


def _read_windows(path, images, count, windows):
    width = 784 if images else 1
    with gzip.open(path, "rb") as stream:
        header = stream.read(16 if images else 8)
        expected = (2051, count, 28, 28) if images else (2049, count)
        if header != struct.pack(">" + "I" * len(expected), *expected):
            raise ValueError(f"{path.name}: IDX 类型、样本数或尺寸不正确")
        result = []
        for start, size in windows:
            stream.seek(len(header) + start * width)
            dest = (np.empty((size, width), dtype=np.float32) if images
                    else np.empty(size, dtype=np.uint8))
            for offset in range(0, size, 1024):
                rows = min(1024, size - offset)
                chunk = stream.read(rows * width)
                if len(chunk) != rows * width:
                    raise ValueError(f"{path.name}: 样本数据不完整")
                raw = np.frombuffer(chunk, dtype=np.uint8)
                if images:
                    np.divide(raw.reshape(rows, width), np.float32(255),
                              out=dest[offset:offset + rows])
                else:
                    if np.any(raw > 9):
                        raise ValueError(f"{path.name}: 数字标签超出 0～9")
                    dest[offset:offset + rows] = raw
            result.append(dest)
        return result


def load_data(data_dir=None):
    """返回训练、验证、测试集；各为 (N×784 的归一化图像, N 个数字标签)。"""
    root = Path(data_dir) if data_dir is not None else Path(__file__).resolve().parent / "mnist"
    batches = []
    for prefix, count, windows in (("train", 60000, [(0, 50000), (50000, 10000)]),
                                   ("t10k", 10000, [(0, 10000)])):
        images = _read_windows(root / f"{prefix}-images-idx3-ubyte.gz", True, count, windows)
        labels = _read_windows(root / f"{prefix}-labels-idx1-ubyte.gz", False, count, windows)
        batches.extend(zip(images, labels))
    return tuple(batches)


def vectorized_result(j):
    """把数字标签变为 10×1 的独热列向量。"""
    out = np.zeros((10, 1), dtype=np.float32)
    out[j, 0] = 1
    return out


def load_data_wrapper(data_dir=None):
    """返回可打乱、可切片的样本列表，供 Network.SGD 和 evaluate 使用。"""
    result = []
    for i, (images, labels) in enumerate(load_data(data_dir)):
        targets = np.eye(10, dtype=np.float32)[labels, :, None] if i == 0 else map(int, labels)
        result.append(list(zip(images.reshape(-1, 784, 1), targets)))
    return tuple(result)


if __name__ == '__main__':
    train, valid, test = load_data_wrapper()
    print('训练、验证、测试样本数：', len(train), len(valid), len(test))
    print('图像与训练标签形状：', train[0][0].shape, train[0][1].shape)
