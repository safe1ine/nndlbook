"""第六章 network3 的 NumPy 移植版；原书的 Theano 源文件可在菜单中对照。
用数组运算实现卷积、最大池化、全连接、dropout 和 softmax 的前向与反向传播。
"""
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from mnist_loader import load_data
from expand_mnist import expand


def load_data_shared(filename='../data/mnist.pkl.gz'):
    training, validation, test = load_data()
    if filename.endswith('mnist_expanded.pkl.gz'):
        training = expand(training)
    elif not filename.endswith('mnist.pkl.gz'):
        raise ValueError('本实验支持 MNIST 及其平移扩充集')
    return training, validation, test


def sigmoid(z):
    return 1 / (1 + np.exp(-np.clip(z, -80, 80)))


def ReLU(z):
    return np.maximum(0, z)


def linear(z):
    return z


tanh = np.tanh


def derivative(fn, a):
    if fn is sigmoid: return a * (1 - a)
    if fn is ReLU: return a > 0
    if fn is tanh: return 1 - a*a
    if fn is linear: return 1
    raise ValueError('未知激活函数')


class FullyConnectedLayer:
    def __init__(self, n_in, n_out, activation_fn=sigmoid, p_dropout=0.0):
        self.w = (np.random.randn(n_in, n_out) / np.sqrt(n_out)).astype('float32')
        self.b = np.random.randn(n_out).astype('float32')
        self.fn, self.p = activation_fn, p_dropout

    def affine(self, x, training):
        self.shape = x.shape
        x = x.reshape(len(x), -1)
        self.mask = ((np.random.random(x.shape) >= self.p) if training and self.p else
                     (1 if training else 1 - self.p))
        self.x = x * self.mask
        return self.x @ self.w + self.b

    def forward(self, x, training):
        self.a = self.fn(self.affine(x, training))
        return self.a

    def affine_grad(self, dz):
        self.dw = self.x.T @ dz
        self.db = dz.sum(axis=0)
        return ((dz @ self.w.T) * self.mask).reshape(self.shape)

    def backward(self, grad):
        return self.affine_grad(grad * derivative(self.fn, self.a))


class SoftmaxLayer(FullyConnectedLayer):
    def __init__(self, n_in, n_out, p_dropout=0.0):
        self.w = np.zeros((n_in, n_out), dtype='float32')
        self.b = np.zeros(n_out, dtype='float32')
        self.p = p_dropout

    def forward(self, x, training):
        z = self.affine(x, training)
        exp = np.exp(z - z.max(axis=1, keepdims=True))
        return exp / exp.sum(axis=1, keepdims=True)

    def backward(self, logits_grad):
        return self.affine_grad(logits_grad)


class ConvPoolLayer:
    def __init__(self, filter_shape, image_shape, poolsize=(2, 2), activation_fn=sigmoid):
        self.shape, self.pool, self.fn = image_shape[1:], poolsize, activation_fn
        f, _, h, w = filter_shape
        self.w = (np.random.randn(*filter_shape) * np.sqrt(np.prod(poolsize)/(f*h*w))).astype('float32')
        self.b = np.random.randn(f).astype('float32')

    def forward(self, x, training):
        self.input_shape = x.shape
        x = x.reshape(-1, *self.shape)
        f, c, h, w = self.w.shape
        windows = sliding_window_view(x, (h, w), axis=(2, 3))
        n, _, rows, cols = windows.shape[:4]
        self.cols = windows.transpose(0, 2, 3, 1, 4, 5).reshape(n*rows*cols, -1)
        # Theano conv2d 默认翻转卷积核。
        z = (self.cols @ self.w[:, :, ::-1, ::-1].reshape(f, -1).T).reshape(n, rows, cols, f).transpose(0, 3, 1, 2)
        self.conv_shape = z.shape
        ph, pw = self.pool
        rh, cw = rows//ph, cols//pw
        tiles = z[:, :, :rh*ph, :cw*pw].reshape(n, f, rh, ph, cw, pw).transpose(0, 1, 2, 4, 3, 5).reshape(n, f, rh, cw, ph*pw)
        self.which = tiles.argmax(axis=-1)
        self.a = self.fn(tiles.max(axis=-1) + self.b[None, :, None, None])
        return self.a

    def backward(self, grad):
        da = grad * derivative(self.fn, self.a)
        self.db = da.sum(axis=(0, 2, 3))
        n, f, rh, cw = da.shape
        ph, pw = self.pool
        pooled = np.zeros((*da.shape, ph*pw), dtype=da.dtype)
        np.put_along_axis(pooled, self.which[..., None], da[..., None], axis=-1)
        dz = np.zeros(self.conv_shape, dtype=da.dtype)
        dz[:, :, :rh*ph, :cw*pw] = pooled.reshape(n, f, rh, cw, ph, pw).transpose(0, 1, 2, 4, 3, 5).reshape(n, f, rh*ph, cw*pw)
        flat = dz.transpose(0, 2, 3, 1).reshape(-1, f)
        self.dw = (flat.T @ self.cols).reshape(self.w.shape)[:, :, ::-1, ::-1]
        _, c, h, w = self.w.shape
        rows, cols = self.conv_shape[-2:]
        patch_grad = (flat @ self.w[:, :, ::-1, ::-1].reshape(f, -1)).reshape(n, rows, cols, c, h, w)
        dx = np.zeros((n, *self.shape), dtype=da.dtype)
        for i in range(h):
            for j in range(w):
                dx[:, :, i:i+rows, j:j+cols] += patch_grad[:, :, :, :, i, j].transpose(0, 3, 1, 2)
        return dx.reshape(self.input_shape)


class Network:
    def __init__(self, layers, mini_batch_size):
        self.layers, self.mini_batch_size = layers, mini_batch_size

    def forward(self, x, training=False):
        for layer in self.layers:
            x = layer.forward(x, training)
        return x

    def predict(self, x):
        return self.forward(x).argmax(axis=1)

    def accuracy(self, data):
        x, y = data
        k = self.mini_batch_size
        return sum(np.count_nonzero(self.predict(x[i:i+k]) == y[i:i+k]) for i in range(0, len(y), k)) / len(y)

    def SGD(self, training_data, epochs, mini_batch_size, eta, validation_data, test_data, lmbda=0.0):
        x, y = training_data
        batches = len(y) // mini_batch_size
        best = -1.0
        for epoch in range(epochs):
            for j in range(batches):
                iteration = epoch*batches + j
                if iteration % 1000 == 0: print('Training mini-batch number', iteration, flush=True)
                sl = slice(j*mini_batch_size, (j+1)*mini_batch_size)
                grad = self.forward(x[sl], training=True)
                grad[np.arange(mini_batch_size), y[sl]] -= 1
                grad /= mini_batch_size
                for layer in reversed(self.layers):
                    grad = layer.backward(grad)
                    layer.w -= eta * (layer.dw + (lmbda/batches)*layer.w)
                    layer.b -= eta * layer.db
            accuracy = self.accuracy(validation_data)
            print(f'Epoch {epoch}: validation accuracy {accuracy:.2%}', flush=True)
            if accuracy >= best:
                best, best_iteration = accuracy, iteration
                test_score = self.accuracy(test_data)
                print(f'Corresponding test accuracy: {test_score:.2%}', flush=True)
        print(f'Best validation accuracy: {best:.2%} at iteration {best_iteration}; test: {test_score:.2%}')
