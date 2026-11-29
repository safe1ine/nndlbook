"""第六章：原图和上下左右各平移一个像素，移入边缘补零。

浏览器版只打乱索引，取一个 mini-batch 时才生成对应图像；与原书的
250,000 张训练图相同，不需要复制整个浮点数组或读写 pickle。
"""
import numpy as np
from mnist_loader import load_data


class ExpandedImages:
    def __init__(self, images, order):
        self.images = images
        self.order = order

    def __len__(self):
        return len(self.order)

    def __getitem__(self, key):
        ids = np.atleast_1d(self.order[key])
        batch = self.images[ids // 5].reshape(-1, 28, 28).copy()
        for kind, (axis, step) in enumerate([(1, 1), (1, -1), (2, 1), (2, -1)], 1):
            mask = ids % 5 == kind
            if mask.any():
                shifted = np.roll(batch[mask], step, axis=axis)
                border = 0 if step == 1 else -1
                if axis == 1:
                    shifted[:, border, :] = 0
                else:
                    shifted[:, :, border] = 0
                batch[mask] = shifted
        flat = batch.reshape(-1, 784)
        return flat[0] if np.isscalar(self.order[key]) else flat


def expand(training_data):
    x, y = training_data
    order = np.random.permutation(len(y) * 5)
    return ExpandedImages(x, order), y[order // 5]


if __name__ == '__main__':
    train, validation, test = load_data()
    images, labels = expand(train)
    print('训练、验证、测试样本数：', len(labels), len(validation[1]), len(test[1]))
    print('首批图像：', images[:10].shape, '标签：', labels[:10])
