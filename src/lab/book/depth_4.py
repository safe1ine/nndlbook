# 第五章：只改变隐藏层数，其余训练条件相同。
import mnist_loader
training_data, validation_data, test_data = mnist_loader.load_data_wrapper()
import network2
net = network2.Network([784, 30, 30, 30, 30, 10])
net.SGD(training_data, 30, 10, 0.1, lmbda=5.0,
        evaluation_data=validation_data, monitor_evaluation_accuracy=True)
