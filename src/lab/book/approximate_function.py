"""第四章图解的课堂实现：用一组 sigmoid 窗口逼近书中的目标函数。"""
import numpy as np
import matplotlib.pyplot as plt


def target(x):
    return 0.2 + 0.4*x**2 + 0.3*x*np.sin(15*x) + 0.05*np.cos(50*x)


def sigmoid(z):
    return 1 / (1 + np.exp(-np.clip(z, -700, 700)))


x = np.linspace(0, 1, 501)
bins = 5  # 修改窗口数量，比较曲线
edges = np.linspace(0, 1, bins+1)
y = target((edges[:-1]+edges[1:])/2)
heights = np.log(y / (1-y))  # 输出神经元还会施加 sigmoid
steps = sigmoid(1000*(x[:, None]-edges[None, :]))
approx = sigmoid((steps[:, :-1]-steps[:, 1:]) @ heights)
print('最大绝对误差：', np.max(np.abs(target(x) - approx)))
plt.plot(x, target(x), label='Target')
plt.plot(x, approx, label='Network')
plt.xlabel('x')
plt.legend()
plt.show()
