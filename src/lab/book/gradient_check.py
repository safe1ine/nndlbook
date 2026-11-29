"""第二章公式的可运行验证（课堂整理）：用中心差分核对反向传播梯度。"""
import numpy as np
from network import Network
from mnist_loader import load_data_wrapper

train, validation, test = load_data_wrapper()
x, y = train[0]
net = Network([784, 30, 10])
db, dw = net.backprop(x, y)
cost = lambda: float(np.sum((net.feedforward(x) - y)**2) / 2)
h = 1e-4
for i, weights in enumerate(net.weights):
    index = np.unravel_index(np.abs(dw[i]).argmax(), weights.shape)
    w = weights[index]
    weights[index] = w + h
    plus = cost()
    weights[index] = w - h
    minus = cost()
    weights[index] = w
    print(f'第 {i+1} 层：反向传播 {dw[i][index]:.8f}；数值梯度 {(plus-minus)/(2*h):.8f}')
