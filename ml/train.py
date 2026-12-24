"""Synthetic-only TrackNet-style heatmap training. No model promoted without real clip testing."""
import argparse, pathlib, numpy as np
import torch
from torch import nn
from torch.utils.data import Dataset, DataLoader
class Synthetic(Dataset):
    def __init__(self,n,seed): self.n=n; self.seed=seed
    def __len__(self): return self.n
    def __getitem__(self,i):
        rng=np.random.default_rng(self.seed+i); h,w=96,160
        y,x=np.mgrid[:h,:w]; cx=rng.uniform(20,w-20); cy=rng.uniform(20,h-20); vx=rng.uniform(-12,12); vy=rng.uniform(-6,6)
        background=rng.uniform(.18,.75,(h,w)).astype(np.float32); frames=[]
        for k in [-1,0,1]:
            ball=np.exp(-((x-cx-k*vx)**2/(2*rng.uniform(1.2,3.5)**2)+(y-cy-k*vy)**2/(2*rng.uniform(1.2,2.5)**2)))
            frame=np.clip(background+rng.normal(0,.03,(h,w))+ball*rng.choice([-1,1])*.45,0,1);frames.append(frame.astype(np.float32))
        target=np.exp(-((x-cx)**2+(y-cy)**2)/8).astype(np.float32)
        return torch.tensor(np.stack(frames)),torch.tensor(target[None])
class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc=nn.Sequential(nn.Conv2d(3,16,3,padding=1),nn.ReLU(),nn.Conv2d(16,24,3,padding=1),nn.ReLU())
        self.mid=nn.Sequential(nn.MaxPool2d(2),nn.Conv2d(24,32,3,padding=1),nn.ReLU(),nn.Conv2d(32,32,3,padding=1),nn.ReLU(),nn.Upsample(scale_factor=2,mode='bilinear',align_corners=False))
        self.head=nn.Sequential(nn.Conv2d(56,24,3,padding=1),nn.ReLU(),nn.Conv2d(24,1,1))
    def forward(self,x):
        a=self.enc(x);return self.head(torch.cat([a,self.mid(a)],1))
def main():
    p=argparse.ArgumentParser();p.add_argument('--epochs',type=int,default=3);p.add_argument('--samples',type=int,default=1500);args=p.parse_args()
    torch.manual_seed(42);device='cuda' if torch.cuda.is_available() else 'cpu';model=Net().to(device);optimizer=torch.optim.Adam(model.parameters(),lr=1e-3);loss=nn.BCEWithLogitsLoss(pos_weight=torch.tensor(20.,device=device))
    for epoch in range(args.epochs):
        model.train();total=0.
        for x,y in DataLoader(Synthetic(args.samples,1),batch_size=16,shuffle=True):
            optimizer.zero_grad();l=loss(model(x.to(device)),y.to(device));l.backward();optimizer.step();total+=l.item()
        print(epoch+1,total)
    model.eval();errors=[]
    with torch.no_grad():
        for x,y in DataLoader(Synthetic(200,1000000),batch_size=16):
            pred=model(x.to(device)).cpu().flatten(1).argmax(1);truth=y.flatten(1).argmax(1)
            errors.extend((((pred%160-truth%160)**2+(pred//160-truth//160)**2).float().sqrt()).tolist())
    print('Synthetic median center error pixels:',np.median(errors))
    out=pathlib.Path('ml/output');out.mkdir(parents=True,exist_ok=True);torch.save(model.cpu().state_dict(),out/'ball.pt')
    torch.onnx.export(model.cpu(),torch.zeros(1,3,96,160),out/'ball.onnx',input_names=['frames'],output_names=['heatmap'],opset_version=17)
if __name__=='__main__':main()
