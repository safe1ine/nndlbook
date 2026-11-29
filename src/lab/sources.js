import loader from './mnist_loader.py?raw';
import network from './network.py?raw';
const book=import.meta.glob('./book/*.py',{query:'?raw',import:'default',eager:true});
export const sources={'mnist_loader.py':loader,'network.py':network,...Object.fromEntries(Object.entries(book).map(([p,s])=>[p.split('/').pop(),s]))};
