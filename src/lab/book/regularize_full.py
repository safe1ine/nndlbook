# 第三章：按正文所列的样本数、监测项和超参数运行。
import mnist_loader
training_data, validation_data, test_data = mnist_loader.load_data_wrapper()
import network2
net = network2.Network([784, 30, 10], cost=network2.CrossEntropyCost)
net.large_weight_initializer()
net.SGD(training_data, 30, 10, 0.5,
        evaluation_data=test_data, lmbda = 5.0,
        monitor_evaluation_accuracy=True, monitor_training_accuracy=True)
